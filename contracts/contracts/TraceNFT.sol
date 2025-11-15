// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract TraceNFT is ERC721URIStorage, AccessControl, ReentrancyGuard {
    bytes32 public constant MINTER = keccak256("MINTER");
    mapping(uint256 => uint256) public parentOf;

    constructor() ERC721("TraceNFT", "TRCE") {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function mintPassport(
        address to,
        uint256 tokenId,
        string calldata tokenURI_,
        uint256 parentTokenId
    ) external onlyRole(MINTER) nonReentrant {
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, tokenURI_);
        if (parentTokenId != 0) {
            parentOf[tokenId] = parentTokenId;
        }
    }


    function supportsInterface(bytes4 interfaceId)
    public
    view
    override(ERC721URIStorage, AccessControl)
    returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
