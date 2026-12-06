// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IAgentID} from "../src/Core.sol";
import {ResearchRegistry} from "../src/ResearchRegistry.sol";

interface DeployVm {
    function envAddress(string calldata name) external view returns (address);
    function envUint(string calldata name) external view returns (uint256);
    function startBroadcast(uint256 privateKey) external;
    function stopBroadcast() external;
}

contract DeployResearchRegistry {
    DeployVm private constant VM = DeployVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant AGENT_ID = 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F;

    function run() external returns (ResearchRegistry registry) {
        require(block.chainid == 56, "BNB Smart Chain mainnet required");
        address attestor = VM.envAddress("GLYPHIN_SETTLEMENT_ATTESTOR");
        address reviewer = VM.envAddress("GLYPHIN_HYPOTHESIS_REVIEWER");
        require(AGENT_ID.code.length != 0, "Official Agent ID registry unavailable");
        VM.startBroadcast(VM.envUint("GLYPHIN_DEPLOYER_PRIVATE_KEY"));
        registry = new ResearchRegistry(IAgentID(AGENT_ID), attestor, reviewer);
        VM.stopBroadcast();
    }
}
