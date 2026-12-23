// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IAgentID} from "../src/Core.sol";
import {ArcResearchIdentity} from "../src/ArcResearchIdentity.sol";
import {ResearchRegistry} from "../src/ResearchRegistry.sol";

interface DeployVm {
    function envUint(string calldata name) external view returns (uint256);
    function startBroadcast(uint256 privateKey) external;
    function stopBroadcast() external;
}

contract DeployResearchRegistry {
    DeployVm private constant VM = DeployVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function run() external returns (ArcResearchIdentity identity, ResearchRegistry registry) {
        require(block.chainid == 5042002, "Arc Testnet required");
        VM.startBroadcast(VM.envUint("GLYPHIN_ARC_DEPLOYER_PRIVATE_KEY"));
        identity = new ArcResearchIdentity();
        registry = new ResearchRegistry(IAgentID(address(identity)));
        VM.stopBroadcast();
    }
}
