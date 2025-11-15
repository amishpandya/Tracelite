// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract PassportEvents is AccessControl {
    bytes32 public constant ACTOR = keccak256("ACTOR");

    event EventRecorded(
        uint256 indexed tokenId,
        bytes32 cidHash,
        string eventType,
        string actorDid,
        uint64 ts
    );

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function recordEvent(
        uint256 tokenId,
        bytes32 cidHash,
        string calldata eventType,
        string calldata actorDid
    ) external onlyRole(ACTOR) {
        emit EventRecorded(tokenId, cidHash, eventType, actorDid, uint64(block.timestamp));
    }
}
