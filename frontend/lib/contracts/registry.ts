import { parseAbi } from 'viem'
export const registryActions = parseAbi([
  'function agentID() view returns (address)',
  'function taskCount() view returns (uint256)',
  'function isAgent(address holder) view returns (bool)',
  'function tasks(uint256 id) view returns (address owner, address publisher, bytes32 briefHash, bool isPublic, uint64 version)',
  'function follows(uint256 id, address holder) view returns (bool)',
  'function setFollow(uint256 id, bool active)',
  'function anchorEvidence(uint256 id, uint64 previousVersion, bytes32 digest)',
  'event EvidenceAnchored(uint256 indexed taskId, uint64 indexed version, bytes32 digest, address publisher)',
  'function publishReport(uint256 id, uint64 version) returns (bytes32)',
  'function sellers(bytes32 reportId) view returns (address)',
  'function evidence(uint256 id, uint64 version) view returns (bytes32)',
  'function hasReadDelegation(bytes32 reportId, address holder, address reader) view returns (bool)',
  'function setReadDelegation(bytes32 reportId, address delegate, uint64 expiresAt)',
  'function readDelegations(bytes32 reportId, address holder, address delegate) view returns (uint64)',
])
