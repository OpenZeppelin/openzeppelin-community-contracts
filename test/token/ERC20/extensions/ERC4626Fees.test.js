import { network } from 'hardhat';
import { expect } from 'chai';

const {
  ethers,
  networkHelpers: { loadFixture },
} = await network.create();

const feeBasisPoints = 500n; // 5%
const valueWithoutFees = 10_000n;
const fees = (valueWithoutFees * feeBasisPoints) / 10_000n;
const valueWithFees = valueWithoutFees + fees;

async function fixture() {
  const [holder, recipient, feeRecipient] = await ethers.getSigners();
  const token = await ethers.deployContract('$ERC20Reentrant');

  const deployVault = (entryFee, entryFeeRecipient, exitFee, exitFeeRecipient) =>
    ethers.deployContract('$ERC4626FeesMock', [
      'Vault',
      'VLT',
      token,
      entryFee,
      entryFeeRecipient,
      exitFee,
      exitFeeRecipient,
    ]);

  // Recipients of the payments sent by `vault` through `_transferOut`, in order.
  const getTransfersOut = async (vault, tx) =>
    (await vault.queryFilter(vault.filters.TransferOut(), (await tx).blockNumber)).map(({ args }) => [...args]);

  return { holder, recipient, feeRecipient, token, deployVault, getTransfersOut };
}

describe('ERC4626Fees', function () {
  beforeEach(async function () {
    Object.assign(this, await loadFixture(fixture));
  });

  describe('input fees', function () {
    beforeEach(async function () {
      this.vault = await this.deployVault(feeBasisPoints, this.feeRecipient, 0n, ethers.ZeroAddress);
      await this.token.$_mint(this.holder, ethers.MaxUint256 / 2n);
      await this.token.$_approve(this.holder, this.vault, ethers.MaxUint256 / 2n);
    });

    it('deposit', async function () {
      await expect(this.vault.previewDeposit(valueWithFees)).to.eventually.equal(valueWithoutFees);
      this.tx = this.vault.connect(this.holder).deposit(valueWithFees, this.recipient);
    });

    it('mint', async function () {
      await expect(this.vault.previewMint(valueWithoutFees)).to.eventually.equal(valueWithFees);
      this.tx = this.vault.connect(this.holder).mint(valueWithoutFees, this.recipient);
    });

    afterEach(async function () {
      await expect(this.tx).to.changeTokenBalances(
        ethers,
        this.token,
        [this.holder, this.vault, this.feeRecipient],
        [-valueWithFees, valueWithoutFees, fees],
      );
      await expect(this.tx).to.changeTokenBalance(ethers, this.vault, this.recipient, valueWithoutFees);
      await expect(this.tx)
        .to.emit(this.vault, 'Deposit')
        .withArgs(this.holder, this.recipient, valueWithFees, valueWithoutFees);

      // the fee goes through `_transferOut`
      await expect(this.getTransfersOut(this.vault, this.tx)).to.eventually.deep.equal([
        [this.feeRecipient.address, fees],
      ]);
    });
  });

  describe('output fees', function () {
    beforeEach(async function () {
      this.vault = await this.deployVault(0n, ethers.ZeroAddress, feeBasisPoints, this.feeRecipient);
      await this.token.$_mint(this.vault, ethers.MaxUint256 / 2n);
      await this.vault.$_mint(this.holder, ethers.MaxUint256 / 2n);
    });

    it('redeem', async function () {
      await expect(this.vault.previewRedeem(valueWithFees)).to.eventually.equal(valueWithoutFees);
      this.tx = this.vault.connect(this.holder).redeem(valueWithFees, this.recipient, this.holder);
    });

    it('withdraw', async function () {
      await expect(this.vault.previewWithdraw(valueWithoutFees)).to.eventually.equal(valueWithFees);
      this.tx = this.vault.connect(this.holder).withdraw(valueWithoutFees, this.recipient, this.holder);
    });

    afterEach(async function () {
      await expect(this.tx).to.changeTokenBalances(
        ethers,
        this.token,
        [this.vault, this.recipient, this.feeRecipient],
        [-valueWithFees, valueWithoutFees, fees],
      );
      await expect(this.tx).to.changeTokenBalance(ethers, this.vault, this.holder, -valueWithFees);
      await expect(this.tx)
        .to.emit(this.vault, 'Withdraw')
        .withArgs(this.holder, this.recipient, this.holder, valueWithoutFees, valueWithFees);

      // both payments go through `_transferOut`, and the fee is paid before the assets
      await expect(this.getTransfersOut(this.vault, this.tx)).to.eventually.deep.equal([
        [this.feeRecipient.address, fees],
        [this.recipient.address, valueWithoutFees],
      ]);
    });
  });

  it('does not move the fees when the vault is the fee recipient', async function () {
    const nonce = await ethers.provider.getTransactionCount(this.holder);
    const vaultAddress = ethers.getCreateAddress({ from: this.holder.address, nonce });
    const vault = await this.deployVault(feeBasisPoints, vaultAddress, feeBasisPoints, vaultAddress);
    expect(vault.target).to.equal(vaultAddress);

    await this.token.$_mint(this.holder, valueWithFees);
    await this.token.$_approve(this.holder, vault, valueWithFees);

    const deposit = vault.connect(this.holder).deposit(valueWithFees, this.holder);
    await expect(deposit).to.changeTokenBalance(ethers, this.token, vault, valueWithFees);
    await expect(this.getTransfersOut(vault, deposit)).to.eventually.deep.equal([]);

    const withdraw = vault.connect(this.holder).withdraw(1_000n, this.recipient, this.holder);
    await expect(withdraw).to.changeTokenBalance(ethers, this.token, vault, -1_000n);
    await expect(this.getTransfersOut(vault, withdraw)).to.eventually.deep.equal([[this.recipient.address, 1_000n]]);
  });
});
