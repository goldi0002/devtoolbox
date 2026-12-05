export interface CidrResult {
  ip: string
  prefix: number
  netmask: string
  wildcard: string
  networkAddress: string
  broadcastAddress: string
  firstUsableIp: string
  lastUsableIp: string
  totalHosts: number
  usableHosts: number
  ipClass: string
  ipType: 'Private' | 'Public' | 'Loopback' | 'Link-Local' | 'Multicast' | 'Reserved'
  ipBinary: string
  netmaskBinary: string
}

const OCTET_RE = /^\d{1,3}$/

export function ipToNumber(ip: string): number {
  const parts = ip.trim().split('.')
  const octets = parts.map(o => (OCTET_RE.test(o) ? Number(o) : NaN))
  if (octets.length !== 4 || octets.some(o => isNaN(o) || o < 0 || o > 255)) {
    throw new Error('Invalid IPv4 address format. Must be 4 octets between 0 and 255.')
  }
  return ((octets[0] << 24) >>> 0) + ((octets[1] << 16) >>> 0) + ((octets[2] << 8) >>> 0) + (octets[3] >>> 0)
}

export function numberToIp(num: number): string {
  const n = num >>> 0
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')
}

export function numberToBinary(num: number): string {
  const n = num >>> 0
  const bin = n.toString(2).padStart(32, '0')
  return `${bin.slice(0, 8)}.${bin.slice(8, 16)}.${bin.slice(16, 24)}.${bin.slice(24, 32)}`
}

export function prefixToNetmask(prefix: number): number {
  if (prefix < 0 || prefix > 32) {
    throw new Error('CIDR prefix must be an integer between 0 and 32.')
  }
  if (prefix === 0) return 0
  return ((0xffffffff << (32 - prefix)) >>> 0)
}

export function calculateCidr(cidrInput: string): CidrResult {
  const clean = cidrInput.trim()
  const parts = clean.split('/')
  
  if (parts.length > 2) {
    throw new Error('Invalid CIDR notation. Expected format like 192.168.1.1/24')
  }

  const ipStr = parts[0]
  const prefixStr = parts[1] ?? '24'
  const prefix = /^\d{1,2}$/.test(prefixStr.trim()) ? parseInt(prefixStr, 10) : NaN

  if (isNaN(prefix) || prefix < 0 || prefix > 32) {
    throw new Error('Prefix length must be between 0 and 32.')
  }

  const ipNum = ipToNumber(ipStr)
  const maskNum = prefixToNetmask(prefix)
  const wildcardNum = (~maskNum) >>> 0
  const networkNum = (ipNum & maskNum) >>> 0
  const broadcastNum = (networkNum | wildcardNum) >>> 0

  const totalHosts = prefix === 32 ? 1 : Math.pow(2, 32 - prefix)
  let usableHosts = 0
  let firstUsableNum = networkNum
  let lastUsableNum = broadcastNum

  if (prefix === 32) {
    usableHosts = 1
    firstUsableNum = networkNum
    lastUsableNum = networkNum
  } else if (prefix === 31) {
    usableHosts = 2
    firstUsableNum = networkNum
    lastUsableNum = broadcastNum
  } else {
    usableHosts = Math.max(0, totalHosts - 2)
    firstUsableNum = (networkNum + 1) >>> 0
    lastUsableNum = (broadcastNum - 1) >>> 0
  }

  // Determine Class
  const firstOctet = (ipNum >>> 24) & 255
  let ipClass = 'Unknown'
  if (firstOctet >= 1 && firstOctet <= 126) ipClass = 'Class A'
  else if (firstOctet === 127) ipClass = 'Class A (Loopback)'
  else if (firstOctet >= 128 && firstOctet <= 191) ipClass = 'Class B'
  else if (firstOctet >= 192 && firstOctet <= 223) ipClass = 'Class C'
  else if (firstOctet >= 224 && firstOctet <= 239) ipClass = 'Class D (Multicast)'
  else if (firstOctet >= 240 && firstOctet <= 255) ipClass = 'Class E (Experimental)'

  // Determine Type / RFC Scope
  let ipType: CidrResult['ipType'] = 'Public'
  const secondOctet = (ipNum >>> 16) & 255
  if (firstOctet === 10) ipType = 'Private'
  else if (firstOctet === 172 && secondOctet >= 16 && secondOctet <= 31) ipType = 'Private'
  else if (firstOctet === 192 && secondOctet === 168) ipType = 'Private'
  else if (firstOctet === 127) ipType = 'Loopback'
  else if (firstOctet === 169 && secondOctet === 254) ipType = 'Link-Local'
  else if (firstOctet >= 224 && firstOctet <= 239) ipType = 'Multicast'
  else if (firstOctet >= 240) ipType = 'Reserved'

  return {
    ip: numberToIp(ipNum),
    prefix,
    netmask: numberToIp(maskNum),
    wildcard: numberToIp(wildcardNum),
    networkAddress: numberToIp(networkNum),
    broadcastAddress: numberToIp(broadcastNum),
    firstUsableIp: numberToIp(firstUsableNum),
    lastUsableIp: numberToIp(lastUsableNum),
    totalHosts,
    usableHosts,
    ipClass,
    ipType,
    ipBinary: numberToBinary(ipNum),
    netmaskBinary: numberToBinary(maskNum),
  }
}


export interface SubnetSlice {
  cidr: string
  network: string
  firstUsable: string
  lastUsable: string
  broadcast: string
  usableHosts: number
}

/**
 * Splits a network into equal subnets of `newPrefix`. Returns at most `limit`
 * slices plus the real total so callers can say "showing N of M".
 */
export function splitSubnet(
  cidrInput: string,
  newPrefix: number,
  limit = 64,
): { total: number; slices: SubnetSlice[] } {
  const base = calculateCidr(cidrInput)
  if (!Number.isInteger(newPrefix) || newPrefix < base.prefix || newPrefix > 32) {
    throw new Error(`New prefix must be between /${base.prefix} and /32.`)
  }
  const total = Math.pow(2, newPrefix - base.prefix)
  const size = Math.pow(2, 32 - newPrefix)
  const start = ipToNumber(base.networkAddress)
  const slices: SubnetSlice[] = []
  for (let i = 0; i < Math.min(total, limit); i++) {
    const sub = calculateCidr(`${numberToIp(start + i * size)}/${newPrefix}`)
    slices.push({
      cidr: `${sub.networkAddress}/${newPrefix}`,
      network: sub.networkAddress,
      firstUsable: sub.firstUsableIp,
      lastUsable: sub.lastUsableIp,
      broadcast: sub.broadcastAddress,
      usableHosts: sub.usableHosts,
    })
  }
  return { total, slices }
}

/** Splits a dotted binary string into network and host bit groups at `prefix`. */
export function bitsOf(num: number): string {
  return (num >>> 0).toString(2).padStart(32, '0')
}
