// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract ActorRegistry is AccessControl {
    bytes32 public constant ADMIN = DEFAULT_ADMIN_ROLE;
    enum Role { None, Manufacturer, Distributor, Retailer }
    mapping(address => Role) public roleOf;
    mapping(address => string) public didOf;

    event ActorSet(address indexed who, Role role, string did);

    constructor() {
        _grantRole(ADMIN, msg.sender);
    }

    function setActor(address who, Role r, string calldata did)
        external
        onlyRole(ADMIN)
    {
        roleOf[who] = r;
        didOf[who] = did;
        emit ActorSet(who, r, did);
    }
}
