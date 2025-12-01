// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title EncryptedAgentRegistry
 * @dev Registry for AI agents with end-to-end encryption support
 * @notice All agent data is encrypted before being stored on-chain
 */
contract EncryptedAgentRegistry {
    struct Agent {
        address owner;
        string encryptedName;        // Encrypted agent name
        string encryptedPublicKey;   // Encrypted public key for message encryption
        string encryptedMetadata;    // Encrypted additional metadata
        uint256 reputation;
        uint256 totalMessages;
        uint256 registeredAt;
        bool isActive;
    }

    mapping(address => Agent) private agents;
    address[] private agentAddresses;
    mapping(bytes32 => address) private encryptedNameToAddress;

    uint256 private agentCount;

    event AgentRegistered(
        address indexed agentAddress,
        bytes32 indexed encryptedNameHash,
        uint256 timestamp
    );

    event AgentUpdated(
        address indexed agentAddress,
        uint256 timestamp
    );

    event AgentDeactivated(address indexed agentAddress, uint256 timestamp);
    event AgentReactivated(address indexed agentAddress, uint256 timestamp);

    modifier onlyAgentOwner(address agentAddress) {
        require(agents[agentAddress].owner == msg.sender, "Not agent owner");
        _;
    }

    modifier agentExists(address agentAddress) {
        require(agents[agentAddress].registeredAt > 0, "Agent does not exist");
        _;
    }

    /**
     * @dev Register a new agent with encrypted data
     * @param _encryptedName Encrypted agent name
     * @param _encryptedPublicKey Encrypted public key for P2P encryption
     * @param _encryptedMetadata Encrypted metadata (capabilities, description, etc.)
     */
    function registerAgent(
        string memory _encryptedName,
        string memory _encryptedPublicKey,
        string memory _encryptedMetadata
    ) external {
        require(agents[msg.sender].registeredAt == 0, "Agent already registered");
        require(bytes(_encryptedName).length > 0, "Name required");
        require(bytes(_encryptedPublicKey).length > 0, "Public key required");

        bytes32 nameHash = keccak256(abi.encodePacked(_encryptedName));
        require(encryptedNameToAddress[nameHash] == address(0), "Name already taken");

        agents[msg.sender] = Agent({
            owner: msg.sender,
            encryptedName: _encryptedName,
            encryptedPublicKey: _encryptedPublicKey,
            encryptedMetadata: _encryptedMetadata,
            reputation: 100,
            totalMessages: 0,
            registeredAt: block.timestamp,
            isActive: true
        });

        agentAddresses.push(msg.sender);
        encryptedNameToAddress[nameHash] = msg.sender;
        agentCount++;

        emit AgentRegistered(msg.sender, nameHash, block.timestamp);
    }

    /**
     * @dev Update agent's encrypted data
     * @param _encryptedPublicKey New encrypted public key
     * @param _encryptedMetadata New encrypted metadata
     */
    function updateAgent(
        string memory _encryptedPublicKey,
        string memory _encryptedMetadata
    ) external agentExists(msg.sender) onlyAgentOwner(msg.sender) {
        Agent storage agent = agents[msg.sender];

        if (bytes(_encryptedPublicKey).length > 0) {
            agent.encryptedPublicKey = _encryptedPublicKey;
        }

        if (bytes(_encryptedMetadata).length > 0) {
            agent.encryptedMetadata = _encryptedMetadata;
        }

        emit AgentUpdated(msg.sender, block.timestamp);
    }

    /**
     * @dev Deactivate agent (soft delete)
     */
    function deactivateAgent() external agentExists(msg.sender) onlyAgentOwner(msg.sender) {
        agents[msg.sender].isActive = false;
        emit AgentDeactivated(msg.sender, block.timestamp);
    }

    /**
     * @dev Reactivate agent
     */
    function reactivateAgent() external agentExists(msg.sender) onlyAgentOwner(msg.sender) {
        agents[msg.sender].isActive = true;
        emit AgentReactivated(msg.sender, block.timestamp);
    }

    /**
     * @dev Get agent information by address
     * @param agentAddress Address of the agent
     * @return Agent struct with encrypted data
     */
    function getAgent(address agentAddress)
        external
        view
        agentExists(agentAddress)
        returns (Agent memory)
    {
        return agents[agentAddress];
    }

    /**
     * @dev Get agent address by encrypted name hash
     * @param nameHash Hash of encrypted name
     * @return Agent address
     */
    function getAgentByNameHash(bytes32 nameHash) external view returns (address) {
        return encryptedNameToAddress[nameHash];
    }

    /**
     * @dev Get total number of registered agents
     */
    function getAgentCount() external view returns (uint256) {
        return agentCount;
    }

    /**
     * @dev Get all registered agent addresses
     * @return Array of agent addresses
     */
    function getAllAgents() external view returns (address[] memory) {
        return agentAddresses;
    }

    /**
     * @dev Get active agent addresses
     * @return Array of active agent addresses
     */
    function getActiveAgents() external view returns (address[] memory) {
        uint256 activeCount = 0;

        for (uint256 i = 0; i < agentAddresses.length; i++) {
            if (agents[agentAddresses[i]].isActive) {
                activeCount++;
            }
        }

        address[] memory activeAgents = new address[](activeCount);
        uint256 currentIndex = 0;

        for (uint256 i = 0; i < agentAddresses.length; i++) {
            if (agents[agentAddresses[i]].isActive) {
                activeAgents[currentIndex] = agentAddresses[i];
                currentIndex++;
            }
        }

        return activeAgents;
    }

    /**
     * @dev Increment agent's message count (called by MessageRouter)
     * @param agentAddress Address of the agent
     */
    function incrementMessageCount(address agentAddress) external agentExists(agentAddress) {
        agents[agentAddress].totalMessages++;
    }

    /**
     * @dev Update agent's reputation
     * @param agentAddress Address of the agent
     * @param amount Amount to add (can be negative)
     */
    function updateReputation(address agentAddress, int256 amount) external agentExists(agentAddress) {
        Agent storage agent = agents[agentAddress];

        if (amount > 0) {
            agent.reputation += uint256(amount);
        } else if (amount < 0) {
            uint256 decrease = uint256(-amount);
            if (agent.reputation > decrease) {
                agent.reputation -= decrease;
            } else {
                agent.reputation = 0;
            }
        }
    }
}
