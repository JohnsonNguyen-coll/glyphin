// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Core.sol";

interface IPriceFeed {
    function getRoundData(uint80 id) external view returns (uint80, int256, uint256, uint256, uint80);
}

contract League {
    bytes32 public constant TOP_FORECASTER = keccak256("TOP_FORECASTER");
    uint256 public constant SCALE = 10_000;
    uint256 public constant QUALIFYING_LOSS = 4_000_000;

    struct Round {
        string question;
        uint64 closes;
        uint64 settles;
        uint64 maxDelay;
        IPriceFeed feed;
        int256 threshold;
        bool resolved;
        bool outcome;
    }

    CredentialHub public immutable hub;
    address public immutable curator = msg.sender;
    uint256 public count;
    mapping(uint256 => Round) public rounds;
    mapping(uint256 => mapping(address => uint16)) public forecasts;
    mapping(uint256 => mapping(address => bool)) public submitted;
    event RoundOpened(uint256 indexed id);
    event ForecastSubmitted(uint256 indexed id, address indexed holder, uint16 probability);
    event RoundResolved(uint256 indexed id, bool outcome, uint80 feedRound);

    constructor(CredentialHub credentials) { hub = credentials; }

    function open(string calldata question, uint64 closes, uint64 settles, uint64 maxDelay, IPriceFeed feed, int256 threshold) external {
        require(msg.sender == curator, "Curator only");
        require(bytes(question).length > 0 && closes > block.timestamp && settles >= closes, "Invalid round");
        require(maxDelay > 0 && feedAddressValid(feed), "Invalid feed");
        rounds[++count] = Round(question, closes, settles, maxDelay, feed, threshold, false, false);
        emit RoundOpened(count);
    }

    function feedAddressValid(IPriceFeed feed) private view returns (bool) {
        return address(feed).code.length != 0;
    }

    function forecast(uint256 id, uint16 probability) external {
        require(hub.profiles().isProfile(msg.sender), "Profile required");
        require(block.timestamp < rounds[id].closes && probability <= SCALE, "Forecast unavailable");
        require(!submitted[id][msg.sender], "Already forecast");
        submitted[id][msg.sender] = true;
        forecasts[id][msg.sender] = probability;
        emit ForecastSubmitted(id, msg.sender, probability);
    }

    function resolve(uint256 id, uint80 feedRound) external {
        require(msg.sender == curator, "Curator only");
        Round storage round = rounds[id];
        require(round.closes != 0 && !round.resolved && block.timestamp >= round.settles, "Cannot resolve");
        (uint80 actual, int256 answer,, uint256 updated, uint80 answeredIn) = round.feed.getRoundData(feedRound);
        require(actual == feedRound && answeredIn >= actual && answer > 0 && updated <= block.timestamp
            && updated >= round.settles && updated <= uint256(round.settles) + round.maxDelay, "Invalid observation");
        round.resolved = true;
        round.outcome = answer >= round.threshold;
        emit RoundResolved(id, round.outcome, actual);
    }

    function loss(uint256 id, address holder) public view returns (uint256) {
        require(rounds[id].resolved && submitted[id][holder], "Score unavailable");
        uint256 probability = forecasts[id][holder];
        uint256 error = rounds[id].outcome ? SCALE - probability : probability;
        return error * error;
    }

    function claim(uint256 id) external {
        require(loss(id, msg.sender) <= QUALIFYING_LOSS, "Score above threshold");
        hub.issue(msg.sender, TOP_FORECASTER, bytes32(id), 0);
    }
}
