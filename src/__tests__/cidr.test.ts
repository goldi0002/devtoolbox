import { describe, it, expect } from 'vitest'
import { calculateCidr, ipToNumber, splitSubnet, prefixToNetmask, bitsOf } from '../utils/cidr'

describe('cidr edge cases', () => {
  it('handles /0', () => {
    const r = calculateCidr('10.1.2.3/0')
    expect(r.netmask).toBe('0.0.0.0')
    expect(r.wildcard).toBe('255.255.255.255')
    expect(r.networkAddress).toBe('0.0.0.0')
    expect(r.broadcastAddress).toBe('255.255.255.255')
    expect(r.totalHosts).toBe(4294967296)
    expect(r.usableHosts).toBe(4294967294)
    expect(r.firstUsableIp).toBe('0.0.0.1')
    expect(r.lastUsableIp).toBe('255.255.255.254')
  })
  it('handles /31 and /32', () => {
    const r31 = calculateCidr('192.168.1.5/31')
    expect([r31.networkAddress, r31.firstUsableIp, r31.lastUsableIp, r31.usableHosts]).toEqual(['192.168.1.4', '192.168.1.4', '192.168.1.5', 2])
    const r32 = calculateCidr('255.255.255.255/32')
    expect([r32.networkAddress, r32.broadcastAddress, r32.firstUsableIp, r32.lastUsableIp, r32.usableHosts]).toEqual([
      '255.255.255.255', '255.255.255.255', '255.255.255.255', '255.255.255.255', 1,
    ])
  })
  it('handles /30 and non-aligned input', () => {
    const r = calculateCidr('172.16.5.77/30')
    expect(r.networkAddress).toBe('172.16.5.76')
    expect(r.broadcastAddress).toBe('172.16.5.79')
    expect(r.usableHosts).toBe(2)
  })
  it('defaults to /24 without a prefix', () => {
    expect(calculateCidr('1.2.3.4').prefix).toBe(24)
  })
  it('rejects malformed input', () => {
    for (const bad of ['1.2.3/24', '1.2.3.256/24', '1.2.3.4/33', '1.2.3.4/', '1.2.3.4/24x', '1..3.4/24', '1e1.2.3.4/8', '1.2.3.4/8/8', '-1.2.3.4/8', 'abc', '1.2.3.4/-1']) {
      expect(() => calculateCidr(bad), bad).toThrow()
    }
  })
  it('masks and bits', () => {
    expect(prefixToNetmask(0)).toBe(0)
    expect(prefixToNetmask(32)).toBe(0xffffffff)
    expect(bitsOf(ipToNumber('128.0.0.1'))).toBe('10000000000000000000000000000001')
  })
})

describe('splitSubnet', () => {
  it('splits a /24 into four /26', () => {
    const { total, slices } = splitSubnet('192.168.1.77/24', 26)
    expect(total).toBe(4)
    expect(slices.map(s => s.cidr)).toEqual(['192.168.1.0/26', '192.168.1.64/26', '192.168.1.128/26', '192.168.1.192/26'])
    expect(slices[3].lastUsable).toBe('192.168.1.254')
    expect(slices[0].usableHosts).toBe(62)
  })
  it('limits output but reports the real total', () => {
    const { total, slices } = splitSubnet('10.0.0.0/8', 16, 10)
    expect(total).toBe(256)
    expect(slices).toHaveLength(10)
    expect(slices[9].cidr).toBe('10.9.0.0/16')
  })
  it('splits /0 and reaches the top of the space', () => {
    const { slices } = splitSubnet('0.0.0.0/0', 1)
    expect(slices.map(s => s.cidr)).toEqual(['0.0.0.0/1', '128.0.0.0/1'])
    expect(slices[1].broadcast).toBe('255.255.255.255')
  })
  it('rejects shorter prefixes and prefixes above /32', () => {
    expect(() => splitSubnet('10.0.0.0/24', 23)).toThrow()
    expect(() => splitSubnet('10.0.0.0/24', 33)).toThrow()
  })
  it('splitting into the same prefix yields itself', () => {
    expect(splitSubnet('10.0.0.5/24', 24).slices[0].cidr).toBe('10.0.0.0/24')
  })
})
