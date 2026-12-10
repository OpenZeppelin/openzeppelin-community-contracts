## 10-12-2026

- `ERC3643IdentityRegistry`: Add an ERC-3643 identity registry that verifies a wallet against the required claim topics and trusted issuers, checking ERC-735 claims by default.
- `ERC3643IdentityRegistryStorage`: Add an ERC-3643 identity registry storage writable by the identity registries bound to it.
- `ERC3643TrustedIssuersRegistry`: Add an ERC-3643 trusted issuers registry indexing the issuers of each claim topic.
- `ERC3643ClaimTopicsRegistry`: Add an ERC-3643 claim topics registry.
- `IERC735`: Add the ERC-735 claim holder getter and the `IERC735ClaimIssuer` claim validity interface.

## 17-11-2026

- Remove `IERC7540`, `IERC7575`, `ERC7540`, `ERC7540AdminDeposit`, `ERC7540AdminRedeem`, `ERC7540DelayDeposit`, `ERC7540DelayRedeem`, `ERC7540EpochDeposit`, `ERC7540EpochRedeem`, `ERC7540SyncDeposit` and `ERC7540SyncRedeem`. These contracts were migrated to `@openzeppelin/contracts` (OpenZeppelin/openzeppelin-contracts#6847).

## 04-11-2026

- `WormholeGatewayAdapter`: `_wormholeRelayer` is now `private`. Use `relayer()` to read it.

## 02-11-2026

- `ERC20uRWA`: `forcedTransfer` now reverts with `ERC20InvalidSender` or `ERC20InvalidReceiver` when `from` or `to` is the zero address. Reported by [@doblev55](https://github.com/doblev55).

## 31-10-2026

- `ERC7540EpochDeposit`, `ERC7540EpochRedeem`: Add epoch-based batch fulfillment strategies for ERC-7540 vaults. Requests submitted in the same epoch share a single queue slot per controller and are settled together at one locked exchange rate when the admin closes the epoch via `_fulfillDeposit` / `_fulfillRedeem`.
- `ERC7540`: Add the `_totalClaimableDepositAssets`, `_totalClaimableDepositShares`, `_totalClaimableRedeemAssets` and `_totalClaimableRedeemShares` hooks. `totalAssets` and the share count used by conversions now account requests fulfilled at a locked rate as settled, even before they are claimed, so that the exchange rate seen by a synchronous side is not skewed by in-flight requests. Custom strategies must implement these hooks (returning 0 if the rate is computed at claim time).
- `ERC7540AdminDeposit`, `ERC7540AdminRedeem`: Report fulfilled but unclaimed requests through the `_totalClaimable*` hooks. `totalAssets` and the share count used by conversions now change at fulfillment instead of at claim time.
- `ERC7540`: `_requestDeposit` now increments `totalPendingDepositAssets` after the asset transfer, so that a pre-transfer hook (e.g. ERC-777 `tokensToSend`) cannot claim against a transiently understated `totalAssets`.
- `ERC7540AdminDeposit`, `ERC7540DelayDeposit`: Record deposit requests after the asset transfer, so that a pre-transfer hook (e.g. ERC-777 `tokensToSend`) cannot observe or fulfill a request whose assets have not been received.
- `ERC7540`: Add the `_getDepositRequestId` and `_getRedeemRequestId` hooks, which return the `requestId` assigned to a new request. `requestDeposit` and `requestRedeem` pass it to `_requestDeposit` / `_requestRedeem`, which no longer return a value. Custom strategies must implement these hooks (returning 0 to aggregate all the requests of a controller). `ERC7540AdminDeposit`, `ERC7540AdminRedeem`, `ERC7540SyncDeposit` and `ERC7540SyncRedeem` return 0, and `ERC7540DelayDeposit`, `ERC7540DelayRedeem` return the maturity timepoint.
- `ERC7540`: Add the internal `_isSolvent` function and the `ERC7540InsufficientAssets` error. `ERC7540AdminRedeem._fulfillRedeem` now reverts when the vault's balance does not cover pending deposits and the assets owed to Claimable redeems.
- `ERC7540`: `totalSupply` is no longer overridden and always equals the sum of ERC-20 balances. The share count used by conversions, which includes pending redeem shares and unminted claimable deposit shares, is now computed by the new internal `_totalOutstandingShares` function. Integrators computing a share price from `totalAssets() / totalSupply()` should use `convertToAssets` instead.

## 30-09-2026

- `ERC7540`: `_setOperator` now reverts with `ERC7540InvalidSelfOperator` when the controller is set as its own operator. A controller always has unrestricted access to its own tokens and requests, and that access cannot be restricted.

## 10-09-2026

- `ERC7786OpenBridge`: Read only the first word of the recipient's return buffer in `receiveMessage`, so a recipient cannot pad its return data to exhaust the caller's gas on the copy.

## 04-08-2026

- `SignerAccessManaged`: Add an `AbstractSigner` whose authority is delegated to the members of a role tracked by an `IAccessManager`. A signature is accepted only when its `[signer][inner signature]` payload is valid and the signer currently holds the bound role.
- `RoleAccount`: Add an account combining `SignerAccessManaged` (ERC-1271 via ERC-7739) and `ERC7821` batched execution, acting on behalf of the current members of a role.
- `RoleAccountFactory`: Add a factory that deploys a deterministic `RoleAccount` per (access manager, role) pair via clones-with-immutable-args.

## 30-07-2026

- Remove `PaymasterCore`, `PaymasterERC20`, `PaymasterERC20Guarantor`, `PaymasterERC721Owner` and `PaymasterSigner`. These contracts were migrated to `@openzeppelin/contracts>=5.7.0` (`PaymasterCore` as `Paymaster`).

## 20-07-2026

- `IERC7943`: Align all interfaces (fungible, non-fungible, multi-token) with the final EIP-7943 specification: replace `canTransact` with `canSend`/`canReceive` and `ERC7943CannotTransact` with `ERC7943CannotSend`/`ERC7943CannotReceive`. `supportsInterface` now reports the final `0x3edbb4c4` fungible interface id.
- `ERC20uRWA`: `setFrozenTokens` no longer caps the frozen amount to the current balance, allowing future balances withholding as required by the spec.
- `ERC20uRWA`: `canTransfer` now returns false only for permissioned rules (insufficient unfrozen balance while within the total balance, or `canSend`/`canReceive` restrictions); plain balance insufficiency no longer returns false.
- `ERC20uRWA`: `_update` enforces `canSend`/`canReceive`, so overrides of these checks apply to actual transfers, minting, and burning (reverting with `ERC20UserRestricted`).
- `ERC20uRWA`: `forcedTransfer` gates the recipient with `canReceive` and bypasses sender-side checks through a transient flag instead of temporarily rewriting the sender's restriction.

## 25-06-2026

- `ERC20uRWA`: A self-directed `forcedTransfer` no longer reduces the frozen balance (previously an unauthorized unfreeze that bypassed the freezer role); it behaves as a regular ERC-20 self-transfer with no frozen adjustment.

## 28-04-2026

- `IERC7540`: Add interface for ERC-7540 asynchronous tokenized vaults, extending ERC-4626 with request-based deposit and redeem flows.
- `IERC7575`: Add interface for ERC-7575 multi-asset vaults.
- `ERC7540`: Add base implementation of ERC-7540 with operator management, configurable share custody, `totalAssets`/`totalSupply` adjustments to keep the share price accurate during the async lifecycle, and virtual hooks for strategy extensions.
- `ERC7540AdminDeposit`, `ERC7540AdminRedeem`: Add admin-controlled fulfillment strategies where a privileged caller transitions requests from Pending to Claimable with an explicit exchange rate.
- `ERC7540DelayDeposit`, `ERC7540DelayRedeem`: Add time-based fulfillment strategies that make requests claimable after a configurable delay, using `Checkpoints.Trace208` to accumulate maturing amounts.
- `ERC7540SyncDeposit`, `ERC7540SyncRedeem`: Add synchronous strategies that preserve standard ERC-4626 behavior on one side of the vault.

## 15-12-2025

- Remove `IERC7802`, `IERC7821` and `IERC7786`. These interfaces were migrated to `@openzeppelin/contracts>=5.5.0`.
- Remove `ERC7786Receiver`. This contract was migrated to `@openzeppelin/contracts>=5.5.0`.
- Updated crosschain bridge contracts terminology from "Recipient" to "Receiver" to align with ERC-7786 specification.
- `PaymasterCore`: Update default version of the ERC-4337 entrypoint to v0.9.

## 02-11-2025

- Remove `WebAuthn`, `SignerWebAuthn`, `ERC7913WebAuthnVerifier`. These contracts were migrated to `@openzeppelin/contracts>=5.5.0`.

## 17-10-2025

- `TimelockControllerEnumerable`: Add enumerable extension of `TimelockController` allowing easy listing/enumeration of scheduled operations and operation batches, with view accessors for indexed/ranged queries and more informative revert errors.

## 25-09-2025

- Split `IERC7943` into `IERC7943Fungible`, `IERC7943NonFungible`, and `IERC7943MultiToken` interfaces for fungible, non-fungible, and multi-token support, respectively.

## 17-09-2025

- `ERC7786Attributes`: Add utility library for parsing and processing ERC-7786 attributes, including safe decoding of `requestRelay(uint256,uint256,address)` attributes from calldata.
- `WormholeGatewayAdapter`: Add ERC-7786 compliant crosschain gateway for sending and receiving messages via Wormhole, supporting request relays and atomic or deferred delivery flows.

## 09-09-2025

- `DKIMRegistry`: Add implementation of ERC-7969 to enable onchain verification of DomainKeys Identified Mail (DKIM) signatures.

## 17-08-2025

- `ERC20Freezable`: Add extension of ERC-20 that allows freezing specific amounts of tokens per account, preventing transfers until unfrozen while maintaining full visibility of balances.
- `ERC20Restricted`: Add extension of ERC-20 that implements user account transfer restrictions through allowlist/blocklist functionality based on ERC-7943.
- `ERC20uRWA`: Add comprehensive ERC-20 extension implementing ERC-7943 specification for unified Real World Assets (uRWAs) with freezing, restrictions, and forced transfer capabilities.
- `ERC20Custodian`: Deprecate in favor of `ERC20Freezable`.
- `ERC20Allowlist`, `ERC20Blocklist`: Deprecate in favor of `ERC20Restricted`.

## 14-08-2025

- `ZKEmailUtils`: Add `tryDecodeEmailProof` function for safe calldata decoding with comprehensive bounds checking and validation for `EmailProof` struct.
- `ZKEmailUtils`: Update `isValidZKEmail` to receive `EmailProof` struct directly instead of `EmailAuthMsg` struct.
- `SignerZKEmail`: Remove `templateId` functionality and switch from `EmailAuthMsg` to direct `EmailProof` validation for streamlined signature verification.
- `ERC7913ZKEmailVerifier`: Remove `templateId` from signature validation logic and update `_decodeKey` function to directly decode `EmailProof` struct.

## 09-08-2025

- `ZKEmailUtils`: Simplify library implementation and remove `Verifier.sol` indirection for cleaner integration with a Groth16Verifier.

## 24-07-2025

- `ERC7786Receiver`: Rename `executeMessage` to `receiveMessage` to align with ERC-7786 specification, remove `attributes` parameter for simplified message handling.

## 22-07-2025

- `WebAuthn`: Replace `verifyMinimal` with `verify` as the standard method, add `verify(challenge, auth, qx, qy, requireUV)` variant for UV flag control, improve backup eligibility/state validation, and make authenticator data flags constants internal for better accessibility.

## 21-07-2025

- Remove `ERC20Bridgeable`. Migrated to `@openzeppelin/contracts>=5.4.0`.

## 19-07-2025

- Remove `Account`, `AccountERC7579`, `AccountERC7579Hooked`, `ERC7812`, `ERC7739Utils`, `ERC7913Utils`, `AbstractSigner`, `SignerECDSA`, `SignerP256`, `SignerRSA`, `SignerERC7702`, `SignerERC7913`, `MultiSignerERC7913`, `MultiSignerERC7913Weighted`, `ERC7913P256Verifier`, `ERC7913PRSAVerifier`. These contracts were migrated to `@openzeppelin/contracts>=5.4.0`.

## 11-07-2025

- `IERC7943`: Add interface for uRWAs (ERC-7943) supporting frozen tokens, forced transfers, and compliance features.

## 16-07-2025

- `ERC7913WebAuthnVerifier`: Add an ERC-7913 signature verifier that supports WebAuthn authentication assertions using P256 keys.

## 08-07-2025

- `WebAuthn.sol`: Add library for on-chain verification of WebAuthn authentication assertions and P256 signatures.
- `SignerWebAuthn.sol`: Add abstract contract for signature validation using WebAuthn or raw P256 signatures.
- `ERC7579SelectorExecutor.sol`: Add an ERC-7579 executor module restricting execution to authorized function selectors per account.
- `ERC7579MultisigStorage.sol`: Add an ERC-7579 multisig module supporting presigned approvals stored in contract storage.

## 23-06-2025

- `AxelarGatewayBase`, `AxelarGatewayDestination`, `AxelarGatewaySource`, `ERC7786Receiver` and `ERC7786Aggregator`: Changed support from CAIP addresses to ERC-7930 addresses.
- `ERC7786Aggregator`: Renamed to `ERC7786OpenBridge`.

## 20-06-2025

- `EnumerableMap`: Add `keys(uint256,uint256)` that returns a subset (slice) of the keys in the map.
- `EnumerableSet`: Add `values(uint256,uint256)` that returns a subset (slice) of the values in the set.

## 03-06-2025

- Moved `ERC7739Utils`, `ERC7913Utils`, `ZKEmailUtils`, abstract signers and ERC-7913 verifiers to `/contracts/utils/cryptography`

## 15-05-2025

- `ERC7579Multisig`: Add an abstract multisig module for ERC-7579 accounts using ERC-7913 signer keys.
- `ERC7579MultisigWeighted`: Add an abstract weighted multisig module that allows different weights to be assigned to signers.
- `ERC7579MultisigConfirmation`: Add an abstract confirmation-based multisig module that each signer to provide a confirmation signature.
- `ERC7579Executor`: Add an executor module that enables executing calls from accounts where the it's installed.
- `ERC7579DelayedExecutor`: Add executor module that adds a delay before executing an account operation.

## 06-05-2025

- `ERC7913ZKEmailVerifier`: Add ERC-7913 signature verifier that enables email-based authentication through zero-knowledge proofs.

## 05-05-2025

- `PaymasterERC20Guarantor`: Add extension of `PaymasterERC20` that enables third parties to guarantee user operations by prefunding gas costs upfront, with repayment handling for successful operations.
- `ERC7579Validator`: Add abstract validator module for ERC-7579 accounts that provides base implementation for signature validation.
- `ERC7579Signature`: Add implementation of `ERC7579Validator` that enables ERC-7579 accounts to integrate with address-less cryptographic keys and account signatures through ERC-7913 signature verification.

## 29-04-2025

- `ERC7913Utils`: Add `areValidSignaturesNow` function to verify multiple signatures from a set of ordered signers.

## 21-04-2025

- `MultiSignerERC7913`: Implementation of `AbstractSigner` that supports multiple ERC-7913 signers with a threshold-based signature verification system.
- `MultiSignerERC7913Weighted`: Extension of `MultiSignerERC7913` that supports assigning different weights to each signer, enabling more flexible governance schemes.

## 16-04-2025

- `ZKEmailUtils`: Add library for ZKEmail signature validation utilities that enables email-based authentication through zero-knowledge proofs, with support for DKIM verification and command template validation.
- `SignerZKEmail`: Add implementation of `AbstractSigner` that enables accounts to use ZKEmail signatures for authentication, leveraging DKIM registry and zero-knowledge proof verification.

## 12-04-2025

- `SignerERC7913`: Abstract signer that verifies signatures using the ERC-7913 workflow.
- `ERC7913P256Verifier` and `ERC7913RSAVerifier`: Ready to use ERC-7913 verifiers that implement key verification for P256 (secp256r1) and RSA keys.
- `ERC7913Utils`: Utilities library for verifying signatures by ERC-7913 formatted signers.

## 11-04-2025

- `EnumerableSetExtended` and `EnumerableMapExtended`: Extensions of the `EnumerableSet` and `EnumerableMap` libraries with more types, including non-value types.

## 03-04-2025

- `PaymasterERC20`: Extension of `PaymasterCore` that sponsors user operations against payment in ERC-20 tokens.
- `PaymasterERC721Owner`: Extension of `PaymasterCore` that approves sponsoring of user operation based on ownership of an ERC-721 NFT.

## 28-03-2025

- Deprecate `Account` and rename `AccountCore` to `Account`.
- Update `Account` and `Paymaster` to support entrypoint v0.8.0.

## 07-03-2025

- `ERC7786Aggregator`: Add an aggregator that implements a meta gateway on top of multiple ERC-7786 gateways.

## 31-01-2025

- `PaymasterCore`: Add a simple ERC-4337 paymaster implementation with minimal logic.
- `PaymasterSigner`: Extension of `PaymasterCore` that approves sponsoring of user operation based on a cryptographic signature verified by the paymaster.

## 15-01-2025

- `AccountCore`: Add an internal `_validateUserOp` function to validate user operations.
- `AccountERC7579`: Extension of `AccountCore` that implements support for ERC-7579 modules of type executor, validator, and fallback handler.
- `AccountERC7579Hooked`: Extension of `AccountERC7579` that implements support for ERC-7579 hook modules.

## 13-01-2025

- Rename `ERC7739Signer` into `ERC7739` to avoid confusion with the `AbstractSigner` family of contracts.
- Remove `AccountERC7821` in favor of `ERC7821`, an ERC-7821 implementation that doesn't rely on (but is compatible with) `AccountCore`.

## 23-12-2024

- `AccountERC7821`: Account implementation that implements ERC-7821 for minimal batch execution interface. No support for additional `opData` is included.

## 16-12-2024

- `AccountCore`: Added a simple ERC-4337 account implementation with minimal logic to process user operations.
- `Account`: Extensions of AccountCore with recommended features that most accounts should have.
- `AbstractSigner`, `SignerECDSA`, `SignerP256`, and `SignerRSA`: Add an abstract contract, and various implementations, for contracts that deal with signature verification. Used by AccountCore and `ERC7739Utils.
- `SignerERC7702`: Implementation of `AbstractSigner` for Externally Owned Accounts (EOAs). Useful with ERC-7702.

## 13-12-2024

- `ERC20Bridgeable`: Extension of ERC-20 that implements a minimal token interface for cross-chain transfers following ERC-7802.

## 29-11-2024

- `ERC7786Receiver`: ERC-7786 generic cross-chain message receiver contract.
- `AxelarGatewayBase`: Cross-chain gateway adapter for the Axelar Network following ERC-7786 that tracks destination gateways and CAIP-2 equivalences.
- `AxelarGatewayDestination`: ERC-7786 gateway destination adapter for the Axelar Network used to receive cross-chain messages.
- `AxelarGatewaySource`: ERC-7786 gateway source adapter for the Axelar Network used to send cross-chain messages.
- `AxelarGatewayDuplex`: Both a destination and source adapter following ERC-7786 for the Axelar Network used to send and receive cross-chain messages.

## 06-11-2024

- `ERC7739Utils`: Add a library that implements a defensive rehashing mechanism to prevent replayability of smart contract signatures based on the ERC-7739.
- `ERC7739Signer`: An abstract contract to validate signatures following the rehashing scheme from `ERC7739Utils`.

## 15-10-2024

- `ERC20Collateral`: Extension of ERC-20 that limits the supply of tokens based on a collateral and time-based expiration.

## 10-10-2024

- `ERC20Allowlist`: Extension of ERC-20 that implements an allow list to enable token transfers, disabled by default.
- `ERC20Blocklist`: Extension of ERC-20 that implements a block list to restrict token transfers, enabled by default.
- : Deprecate in favor of `ERC20Freezable`.: Extension of ERC-20 that allows a custodian to freeze user's tokens by a certain amount.

## 03-10-2024

- `OnTokenTransferAdapter`: An adapter that exposes `transferAndCall` on top of an ERC-1363 receiver.

## 15-05-2024

- `HybridProxy`: Add a proxy contract that can either use a beacon to retrieve the implementation or fallback to an address in the ERC-1967's implementation slot.

## 11-05-2024

- `AccessManagerLight`: Add a simpler version of the `AccessManager` in OpenZeppelin Contracts.
- `ERC4626Fees`: Extension of ERC-4626 that implements fees on entry and exit from the vault.
- `Masks`: Add library to handle `bytes32` masks.
