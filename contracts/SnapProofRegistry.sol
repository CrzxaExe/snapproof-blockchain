// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SnapProofRegistry {
    struct Proof {
        bytes32 fileHash;
        uint64 dHash;
        address owner;
        uint64 registeredAt;
        string label;
    }

    mapping(bytes32 => Proof) private _proofs;
    mapping(bytes32 => bool) private _exists;
    bytes32[] private _proofIds;

    event ProofRegistered(
        bytes32 indexed fileHash,
        address indexed owner,
        uint64 registeredAt,
        uint64 dHash,
        string label
    );

    error EmptyHash();
    error ProofAlreadyExists(bytes32 fileHash);
    error LabelTooLong();

    function register(
        bytes32 fileHash,
        uint64 dHash,
        string calldata label
    ) external {
        if (fileHash == bytes32(0)) revert EmptyHash();
        if (_exists[fileHash]) revert ProofAlreadyExists(fileHash);
        if (bytes(label).length > 120) revert LabelTooLong();

        _proofs[fileHash] = Proof({
            fileHash: fileHash,
            dHash: dHash,
            owner: msg.sender,
            registeredAt: uint64(block.timestamp),
            label: label
        });
        _exists[fileHash] = true;
        _proofIds.push(fileHash);

        emit ProofRegistered(
            fileHash,
            msg.sender,
            uint64(block.timestamp),
            dHash,
            label
        );
    }

    function getProof(bytes32 fileHash) external view returns (Proof memory) {
        return _proofs[fileHash];
    }

    function hasProof(bytes32 fileHash) external view returns (bool) {
        return _exists[fileHash];
    }

    function totalProofs() external view returns (uint256) {
        return _proofIds.length;
    }

    function proofIdAt(uint256 index) external view returns (bytes32) {
        return _proofIds[index];
    }
}
