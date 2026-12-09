import { network } from 'hardhat';
import { expect } from 'chai';

const {
  ethers,
  networkHelpers: { loadFixture, time },
} = await network.create();

const contractName = '$VestingWalletRevocable';

async function fixture() {
  const amount = ethers.parseEther('100');
  const duration = 10_000n;
  const start = BigInt(await time.latest()) + 100n;

  const [sender, beneficiary, other] = await ethers.getSigners();
  const mock = await ethers.deployContract(contractName, [beneficiary, start, duration]);

  const token = await ethers.deployContract('ERC20Mock');
  await token.mint(mock, amount);
  await sender.sendTransaction({ to: mock, value: amount });

  return { mock, duration, start, beneficiary, other, token, amount };
}

describe(contractName, function () {
  beforeEach(async function () {
    Object.assign(this, await loadFixture(fixture));
  });

  it('check vesting contract', async function () {
    expect(await this.mock.owner()).to.equal(this.beneficiary);
    expect(await this.mock.start()).to.equal(this.start);
    expect(await this.mock.duration()).to.equal(this.duration);
    expect(await this.mock.end()).to.equal(this.start + this.duration);
    expect(await this.mock.isRevoked()).to.be.false;
    expect(await this.mock.revokedAt()).to.equal(0);
  });

  it('follows the vesting schedule before revocation', async function () {
    await time.increaseTo(this.start + this.duration / 2n);

    expect(await this.mock.vestedAmount(this.start + this.duration / 2n)).to.equal(this.amount / 2n);
    expect(await this.mock.releasable()).to.equal(this.amount / 2n);
    expect(
      await this.mock['vestedAmount(address,uint64)'](this.token, this.start + this.duration / 2n),
    ).to.equal(this.amount / 2n);
    expect(await this.mock['releasable(address)'](this.token)).to.equal(this.amount / 2n);
  });

  describe('revocation', function () {
    describe('Eth revocation', function () {
      it('returns the unvested eth and keeps the vested eth releasable', async function () {
        await time.setNextBlockTimestamp(this.start + this.duration / 2n);

        const tx = await this.mock.connect(this.beneficiary)['revoke()']();
        await expect(tx)
          .to.emit(this.mock, 'VestingRevoked')
          .and.to.emit(this.mock, 'EtherRevoked')
          .withArgs(this.amount / 2n);

        const receipt = await tx.wait();
        const block = await ethers.provider.getBlock(receipt.blockNumber);
        expect(await this.mock.isRevoked()).to.be.true;
        expect(await this.mock.revokedAt()).to.equal(block.timestamp);
        expect(await this.mock.returned()).to.equal(this.amount / 2n);

        // The vested half is still releasable, and nothing more vests afterwards.
        expect(await this.mock.releasable()).to.equal(this.amount / 2n);
        await time.increaseTo(this.start + this.duration);
        expect(await this.mock.vestedAmount(this.start + this.duration)).to.equal(this.amount / 2n);
        expect(await this.mock.releasable()).to.equal(this.amount / 2n);

        await expect(this.mock.connect(this.beneficiary)['release()']()).to.changeEtherBalances(
          ethers,
          [this.mock, this.beneficiary],
          [-this.amount / 2n, this.amount / 2n],
        );
      });

      it('returns the full balance when revoked before the vesting starts', async function () {
        await expect(this.mock.connect(this.beneficiary)['revoke()']())
          .to.emit(this.mock, 'EtherRevoked')
          .withArgs(this.amount);

        expect(await this.mock.releasable()).to.equal(0);
        expect(await this.mock.vestedAmount(this.start)).to.equal(0);
      });

      it('returns nothing when revoked after the vesting ends', async function () {
        await time.setNextBlockTimestamp(this.start + this.duration);

        await expect(this.mock.connect(this.beneficiary)['revoke()']())
          .to.emit(this.mock, 'EtherRevoked')
          .withArgs(0);

        expect(await this.mock.releasable()).to.equal(this.amount);
      });

      it('accounts for assets released before revocation', async function () {
        // Release a quarter at 25%, then revoke at 50%: the vested amount is 50,
        // 25 were already released, so the unvested 50 must be returned (not 25).
        await time.setNextBlockTimestamp(this.start + this.duration / 4n);
        await this.mock.connect(this.beneficiary)['release()']();

        await time.setNextBlockTimestamp(this.start + this.duration / 2n);
        await expect(this.mock.connect(this.beneficiary)['revoke()']())
          .to.emit(this.mock, 'EtherRevoked')
          .withArgs(this.amount / 2n);

        // The remaining vested quarter is still releasable.
        expect(await this.mock.releasable()).to.equal(this.amount / 4n);
        expect(await this.mock.vestedAmount(this.start + this.duration / 2n)).to.equal(this.amount / 2n);
      });

      it('reverts when revoking the eth twice', async function () {
        await this.mock.connect(this.beneficiary)['revoke()']();

        await expect(this.mock.connect(this.beneficiary)['revoke()']()).to.be.revertedWithCustomError(
          this.mock,
          'VestingWalletAlreadyRevoked',
        );
      });

      it('returns the unvested part of eth deposited after revocation', async function () {
        await time.setNextBlockTimestamp(this.start + this.duration / 2n);
        await this.mock.connect(this.beneficiary)['revoke()']();

        // Deposit the same amount again after the revocation.
        await this.beneficiary.sendTransaction({ to: this.mock, value: this.amount });

        // Nothing more vests, even at the end of the original schedule.
        await time.increaseTo(this.start + this.duration);

        // The frozen schedule makes half of the new deposit releasable; the other half is
        // returned by calling revoke again instead of staying locked in the contract.
        await expect(this.mock.connect(this.beneficiary)['revoke()']())
          .to.emit(this.mock, 'EtherRevoked')
          .withArgs(this.amount / 2n);
        expect(await this.mock.returned()).to.equal(this.amount);
        expect(await this.mock.releasable()).to.equal(this.amount);

        await expect(this.mock.connect(this.beneficiary)['release()']()).to.changeEtherBalances(
          ethers,
          [this.mock, this.beneficiary],
          [-this.amount, this.amount],
        );
        expect(await ethers.provider.getBalance(await this.mock.getAddress())).to.equal(0);

        // With nothing left to return, revoking again reverts as before.
        await expect(this.mock.connect(this.beneficiary)['revoke()']()).to.be.revertedWithCustomError(
          this.mock,
          'VestingWalletAlreadyRevoked',
        );
      });

      it('reverts when revoked by a non-owner', async function () {
        await expect(this.mock.connect(this.other)['revoke()']())
          .to.be.revertedWithCustomError(this.mock, 'OwnableUnauthorizedAccount')
          .withArgs(this.other);
      });
    });

    describe('ERC20 revocation', function () {
      it('returns the unvested tokens and keeps the vested tokens releasable', async function () {
        await time.setNextBlockTimestamp(this.start + this.duration / 2n);

        await expect(this.mock.connect(this.beneficiary)['revoke(address)'](this.token))
          .to.emit(this.mock, 'VestingRevoked')
          .and.to.emit(this.mock, 'ERC20Revoked')
          .withArgs(this.token, this.amount / 2n);

        expect(await this.mock.isRevoked()).to.be.true;
        expect(await this.mock['returned(address)'](this.token)).to.equal(this.amount / 2n);

        expect(await this.mock['releasable(address)'](this.token)).to.equal(this.amount / 2n);
        await time.increaseTo(this.start + this.duration);
        expect(
          await this.mock['vestedAmount(address,uint64)'](this.token, this.start + this.duration),
        ).to.equal(this.amount / 2n);

        await expect(this.mock.connect(this.beneficiary)['release(address)'](this.token)).to.changeTokenBalances(
          ethers,
          this.token,
          [this.mock, this.beneficiary],
          [-this.amount / 2n, this.amount / 2n],
        );
      });

      it('accounts for tokens released before revocation', async function () {
        await time.setNextBlockTimestamp(this.start + this.duration / 4n);
        await this.mock.connect(this.beneficiary)['release(address)'](this.token);

        await time.setNextBlockTimestamp(this.start + this.duration / 2n);
        await expect(this.mock.connect(this.beneficiary)['revoke(address)'](this.token))
          .to.emit(this.mock, 'ERC20Revoked')
          .withArgs(this.token, this.amount / 2n);

        expect(await this.mock['releasable(address)'](this.token)).to.equal(this.amount / 4n);
      });

      it('reverts when revoking the same token twice', async function () {
        await this.mock.connect(this.beneficiary)['revoke(address)'](this.token);

        await expect(this.mock.connect(this.beneficiary)['revoke(address)'](this.token)).to.be.revertedWithCustomError(
          this.mock,
          'VestingWalletAlreadyRevoked',
        );
      });

      it('returns the unvested part of tokens deposited after revocation', async function () {
        await time.setNextBlockTimestamp(this.start + this.duration / 2n);
        await this.mock.connect(this.beneficiary)['revoke(address)'](this.token);

        // Deposit the same amount of tokens again after the revocation. Token transfers
        // cannot be blocked, so the wallet must be able to return the unvested part.
        await this.token.mint(this.mock, this.amount);

        // Nothing more vests, even at the end of the original schedule.
        await time.increaseTo(this.start + this.duration);

        await expect(this.mock.connect(this.beneficiary)['revoke(address)'](this.token))
          .to.emit(this.mock, 'ERC20Revoked')
          .withArgs(this.token, this.amount / 2n);
        expect(await this.mock['returned(address)'](this.token)).to.equal(this.amount);
        expect(await this.mock['releasable(address)'](this.token)).to.equal(this.amount);

        await expect(this.mock.connect(this.beneficiary)['release(address)'](this.token)).to.changeTokenBalances(
          ethers,
          this.token,
          [this.mock, this.beneficiary],
          [-this.amount, this.amount],
        );
        expect(await this.token.balanceOf(await this.mock.getAddress())).to.equal(0);

        // With nothing left to return, revoking again reverts as before.
        await expect(this.mock.connect(this.beneficiary)['revoke(address)'](this.token)).to.be.revertedWithCustomError(
          this.mock,
          'VestingWalletAlreadyRevoked',
        );
      });

      it('reverts when revoked by a non-owner', async function () {
        await expect(this.mock.connect(this.other)['revoke(address)'](this.token))
          .to.be.revertedWithCustomError(this.mock, 'OwnableUnauthorizedAccount')
          .withArgs(this.other);
      });

      it('revoking one asset does not revoke the other', async function () {
        await time.setNextBlockTimestamp(this.start + this.duration / 2n);
        await this.mock.connect(this.beneficiary)['revoke(address)'](this.token);

        // The eth schedule is frozen (no more vesting), but the eth itself was not returned.
        expect(await this.mock.returned()).to.equal(0);
        expect(await this.mock.releasable()).to.equal(this.amount / 2n);

        await expect(this.mock.connect(this.beneficiary)['revoke()']())
          .to.emit(this.mock, 'EtherRevoked')
          .withArgs(this.amount / 2n);
      });
    });
  });
});
