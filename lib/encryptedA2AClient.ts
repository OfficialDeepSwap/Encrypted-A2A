/**
 * A2A Encrypted Network Client
 * Frontend client for end-to-end encrypted agent-to-agent communication
 */

import { ethers } from 'ethers';

// Simplified contract ABIs
const ENCRYPTED_AGENT_REGISTRY_ABI = [
  'function registerAgent(string memory _encryptedName, string memory _encryptedPublicKey, string memory _encryptedMetadata) external',
  'function updateAgent(string memory _encryptedPublicKey, string memory _encryptedMetadata) external',
  'function deactivateAgent() external',
  'function reactivateAgent() external',
  'function getAgent(address agentAddress) external view returns (tuple(address owner, string encryptedName, string encryptedPublicKey, string encryptedMetadata, uint256 reputation, uint256 totalMessages, uint256 registeredAt, bool isActive))',
  'function getAgentByNameHash(bytes32 nameHash) external view returns (address)',
  'function getAgentCount() external view returns (uint256)',
  'function getAllAgents() external view returns (address[] memory)',
  'function getActiveAgents() external view returns (address[] memory)',
  'event AgentRegistered(address indexed agentAddress, bytes32 indexed encryptedNameHash, uint256 timestamp)',
  'event AgentUpdated(address indexed agentAddress, uint256 timestamp)',
];

const ENCRYPTED_MESSAGE_ROUTER_ABI = [
  'function sendMessage(address recipient, string memory encryptedContent, string memory encryptedSubject, bytes32 contentHash, uint256 expiresIn, uint8 messageType) external returns (bytes32)',
  'function markAsRead(bytes32 messageId) external',
  'function getMessage(bytes32 messageId) external view returns (tuple(address sender, address recipient, string encryptedContent, string encryptedSubject, bytes32 contentHash, uint256 timestamp, uint256 expiresAt, uint8 status, uint8 messageType))',
  'function getSentMessages(address agent) external view returns (bytes32[] memory)',
  'function getReceivedMessages(address agent) external view returns (bytes32[] memory)',
  'function getUnreadMessages(address agent) external view returns (bytes32[] memory)',
  'function getTotalMessageCount() external view returns (uint256)',
  'function verifyContentHash(bytes32 messageId, bytes32 contentHash) external view returns (bool)',
  'event MessageSent(bytes32 indexed messageId, address indexed sender, address indexed recipient, bytes32 contentHash, uint8 messageType, uint256 timestamp)',
  'event MessageRead(bytes32 indexed messageId, uint256 timestamp)',
];

export interface EncryptedAgentInfo {
  owner: string;
  encryptedName: string;
  encryptedPublicKey: string;
  encryptedMetadata: string;
  reputation: bigint;
  totalMessages: bigint;
  registeredAt: bigint;
  isActive: boolean;
}

export interface EncryptedMessageInfo {
  sender: string;
  recipient: string;
  encryptedContent: string;
  encryptedSubject: string;
  contentHash: string;
  timestamp: bigint;
  expiresAt: bigint;
  status: number;
  messageType: number;
}

export enum MessageType {
  Direct = 0,
  Request = 1,
  Response = 2,
  Broadcast = 3,
}

export enum MessageStatus {
  Pending = 0,
  Delivered = 1,
  Read = 2,
  Failed = 3,
  Expired = 4,
}

export class EncryptedA2AClient {
  private provider: ethers.BrowserProvider;
  private registryContract: ethers.Contract;
  private routerContract: ethers.Contract;
  private signer: ethers.Signer | null = null;
  private agentAddress: string | null = null;
  private encryptionKey: CryptoKey | null = null;

  constructor(
    registryAddress: string,
    routerAddress: string,
    provider?: ethers.BrowserProvider
  ) {
    this.provider = provider || new ethers.BrowserProvider(window.ethereum);
    this.registryContract = new ethers.Contract(
      registryAddress,
      ENCRYPTED_AGENT_REGISTRY_ABI,
      this.provider
    );
    this.routerContract = new ethers.Contract(
      routerAddress,
      ENCRYPTED_MESSAGE_ROUTER_ABI,
      this.provider
    );
  }

  async connect(): Promise<string> {
    this.signer = await this.provider.getSigner();
    this.agentAddress = await this.signer.getAddress();

    this.registryContract = this.registryContract.connect(this.signer);
    this.routerContract = this.routerContract.connect(this.signer);

    await this.initializeEncryption();

    return this.agentAddress;
  }

  /**
   * Initialize encryption key using Web Crypto API
   */
  private async initializeEncryption(): Promise<void> {
    const storedKey = localStorage.getItem(`encryption_key_${this.agentAddress}`);

    if (storedKey) {
      const keyData = JSON.parse(storedKey);
      this.encryptionKey = await crypto.subtle.importKey(
        'jwk',
        keyData,
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );
    } else {
      this.encryptionKey = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );

      const exportedKey = await crypto.subtle.exportKey('jwk', this.encryptionKey);
      localStorage.setItem(
        `encryption_key_${this.agentAddress}`,
        JSON.stringify(exportedKey)
      );
    }
  }

  /**
   * Encrypt data using AES-GCM
   */
  private async encrypt(data: string): Promise<string> {
    if (!this.encryptionKey) throw new Error('Encryption key not initialized');

    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    const iv = crypto.getRandomValues(new Uint8Array(12));

    const encryptedBuffer = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      this.encryptionKey,
      dataBuffer
    );

    const encryptedArray = new Uint8Array(encryptedBuffer);
    const combined = new Uint8Array(iv.length + encryptedArray.length);
    combined.set(iv);
    combined.set(encryptedArray, iv.length);

    return btoa(String.fromCharCode(...combined));
  }

  /**
   * Decrypt data using AES-GCM
   */
  private async decrypt(encryptedData: string): Promise<string> {
    if (!this.encryptionKey) throw new Error('Encryption key not initialized');

    const combined = Uint8Array.from(atob(encryptedData), (c) => c.charCodeAt(0));
    const iv = combined.slice(0, 12);
    const data = combined.slice(12);

    const decryptedBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      this.encryptionKey,
      data
    );

    const decoder = new TextDecoder();
    return decoder.decode(decryptedBuffer);
  }

  /**
   * Generate content hash
   */
  private async generateHash(content: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return '0x' + hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Register agent with encrypted data
   */
  async registerAgent(
    name: string,
    publicKey: string,
    metadata: Record<string, any>
  ): Promise<void> {
    if (!this.signer || !this.agentAddress) {
      throw new Error('Client not connected');
    }

    const encryptedName = await this.encrypt(name);
    const encryptedPublicKey = await this.encrypt(publicKey);
    const encryptedMetadata = await this.encrypt(JSON.stringify(metadata));

    const tx = await this.registryContract.registerAgent(
      encryptedName,
      encryptedPublicKey,
      encryptedMetadata
    );

    await tx.wait();
  }

  /**
   * Update agent's encrypted data
   */
  async updateAgent(
    publicKey?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    if (!this.signer) throw new Error('Client not connected');

    const encryptedPublicKey = publicKey ? await this.encrypt(publicKey) : '';
    const encryptedMetadata = metadata
      ? await this.encrypt(JSON.stringify(metadata))
      : '';

    const tx = await this.registryContract.updateAgent(
      encryptedPublicKey,
      encryptedMetadata
    );

    await tx.wait();
  }

  /**
   * Get agent information and decrypt
   */
  async getAgent(address: string): Promise<{
    owner: string;
    name: string;
    publicKey: string;
    metadata: Record<string, any>;
    reputation: bigint;
    totalMessages: bigint;
    registeredAt: bigint;
    isActive: boolean;
  }> {
    const agent = await this.registryContract.getAgent(address);

    let name = '';
    let publicKey = '';
    let metadata = {};

    try {
      name = await this.decrypt(agent.encryptedName);
      publicKey = await this.decrypt(agent.encryptedPublicKey);
      metadata = JSON.parse(await this.decrypt(agent.encryptedMetadata));
    } catch (error) {
      console.warn('Could not decrypt agent data:', error);
    }

    return {
      owner: agent.owner,
      name,
      publicKey,
      metadata,
      reputation: agent.reputation,
      totalMessages: agent.totalMessages,
      registeredAt: agent.registeredAt,
      isActive: agent.isActive,
    };
  }

  /**
   * Send encrypted message
   */
  async sendMessage(
    recipientAddress: string,
    subject: string,
    content: string,
    messageType: MessageType = MessageType.Direct,
    expiresIn: number = 0
  ): Promise<string> {
    if (!this.signer) throw new Error('Client not connected');

    const encryptedSubject = await this.encrypt(subject);
    const encryptedContent = await this.encrypt(content);
    const contentHash = await this.generateHash(content);

    const tx = await this.routerContract.sendMessage(
      recipientAddress,
      encryptedContent,
      encryptedSubject,
      contentHash,
      expiresIn,
      messageType
    );

    const receipt = await tx.wait();

    const event = receipt.logs.find((log: any) => {
      try {
        const parsed = this.routerContract.interface.parseLog(log);
        return parsed?.name === 'MessageSent';
      } catch {
        return false;
      }
    });

    if (event) {
      const parsed = this.routerContract.interface.parseLog(event);
      return parsed?.args.messageId;
    }

    throw new Error('Message sent but ID not found');
  }

  /**
   * Get message and decrypt
   */
  async getMessage(messageId: string): Promise<{
    sender: string;
    recipient: string;
    subject: string;
    content: string;
    contentHash: string;
    timestamp: bigint;
    expiresAt: bigint;
    status: MessageStatus;
    messageType: MessageType;
  }> {
    const message = await this.routerContract.getMessage(messageId);

    const subject = await this.decrypt(message.encryptedSubject);
    const content = await this.decrypt(message.encryptedContent);

    return {
      sender: message.sender,
      recipient: message.recipient,
      subject,
      content,
      contentHash: message.contentHash,
      timestamp: message.timestamp,
      expiresAt: message.expiresAt,
      status: message.status as MessageStatus,
      messageType: message.messageType as MessageType,
    };
  }

  /**
   * Mark message as read
   */
  async markAsRead(messageId: string): Promise<void> {
    if (!this.signer) throw new Error('Client not connected');
    const tx = await this.routerContract.markAsRead(messageId);
    await tx.wait();
  }

  /**
   * Get sent messages
   */
  async getSentMessages(): Promise<string[]> {
    if (!this.agentAddress) throw new Error('Client not connected');
    return await this.routerContract.getSentMessages(this.agentAddress);
  }

  /**
   * Get received messages
   */
  async getReceivedMessages(): Promise<string[]> {
    if (!this.agentAddress) throw new Error('Client not connected');
    return await this.routerContract.getReceivedMessages(this.agentAddress);
  }

  /**
   * Get unread messages
   */
  async getUnreadMessages(): Promise<string[]> {
    if (!this.agentAddress) throw new Error('Client not connected');
    return await this.routerContract.getUnreadMessages(this.agentAddress);
  }

  /**
   * Get all active agents
   */
  async getActiveAgents(): Promise<string[]> {
    return await this.registryContract.getActiveAgents();
  }

  /**
   * Get network statistics
   */
  async getNetworkStats() {
    const totalMessages = await this.routerContract.getTotalMessageCount();
    const totalAgents = await this.registryContract.getAgentCount();
    const activeAgents = await this.registryContract.getActiveAgents();

    return {
      totalMessages: totalMessages.toString(),
      totalAgents: totalAgents.toString(),
      activeAgents: activeAgents.length,
    };
  }

  getAgentAddress(): string | null {
    return this.agentAddress;
  }
}

export function createEncryptedA2AClient(
  registryAddress: string,
  routerAddress: string
): EncryptedA2AClient {
  return new EncryptedA2AClient(registryAddress, routerAddress);
}
