import React, { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react'
import SectionPanel from '../../ui/SectionPanel'
import TextInputField from '../../ui/TextInputField'
import TextAreaField from '../../ui/TextAreaField'
import CopyButton from '../../CopyButton'
import QrScanHint from './QrScanHint'
import { assessScanReliability } from '../../../utils/qrScanReliability'
import {
  generateCustomSvg,
  generateEps,
  generateRasterDataUrl,
  analyzePayloadSafety,
  ErrorCorrectionLevel,
  ModuleShape,
  EyeShape,
  QrVectorOptions
} from '../../../utils/qrVectorEngine'
import {
  Download,
  QrCode as QrCodeIcon,
  Globe,
  Wifi,
  Mail,
  Phone,
  MessageSquare,
  Copy,
  Check,
  ShieldCheck,
  Sliders,
  Sparkles,
  Layers,
  FileCode,
  Image as ImageIcon,
  AlertTriangle,
  Upload,
  RefreshCw,
  Eye,
  CreditCard,
  MapPin,
  Grid3x3,
  RotateCcw
} from 'lucide-react'

type InputType = 'url' | 'text' | 'wifi' | 'vcard' | 'email' | 'phone' | 'sms' | 'crypto' | 'geo'
type ExportFormat = 'svg' | 'eps' | 'png' | 'jpeg'

const PRESET_LOGOS = [
  { id: 'globe', label: 'Web / Link', icon: Globe },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { id: 'mail', label: 'Email', icon: Mail },
  { id: 'phone', label: 'Phone', icon: Phone },
  { id: 'shield', label: 'Secure', icon: ShieldCheck },
  { id: 'crypto', label: 'Bitcoin', icon: CreditCard },
]

const BulkQrGenerator = lazy(() => import('./BulkQrGenerator'))

export default function QrCodeGenerator() {
  const [mode, setMode] = useState<'single' | 'bulk'>('single')
  const [inputType, setInputType] = useState<InputType>('url')
  const [textValue, setTextValue] = useState('https://www.toolbox4devs.com')

  // Wi-Fi states
  const [wifiSsid, setWifiSsid] = useState('Office_Guest_WiFi')
  const [wifiPassword, setWifiPassword] = useState('SecurePass2026')
  const [wifiEncryption, setWifiEncryption] = useState<'WPA' | 'WEP' | 'nopass'>('WPA')
  const [wifiHidden, setWifiHidden] = useState(false)

  // vCard Contact states
  const [vcardName, setVcardName] = useState('Alex Morgan')
  const [vcardOrg, setVcardOrg] = useState('DevStudio Inc.')
  const [vcardTitle, setVcardTitle] = useState('Lead Software Engineer')
  const [vcardPhone, setVcardPhone] = useState('+1 (555) 234-5678')
  const [vcardEmail, setVcardEmail] = useState('alex@example.com')
  const [vcardUrl, setVcardUrl] = useState('https://example.com')

  // Email states
  const [emailTo, setEmailTo] = useState('contact@toolbox4devs.com')
  const [emailSubject, setEmailSubject] = useState('Inquiry from QR code')
  const [emailBody, setEmailBody] = useState('Hello, I scanned your vector QR code...')

  // Phone & SMS
  const [phoneTel, setPhoneTel] = useState('+1234567890')
  const [smsPhone, setSmsPhone] = useState('+1234567890')
  const [smsMessage, setSmsMessage] = useState('Hello! Check out ToolBox4Devs.')

  // Crypto & Geo
  const [cryptoCoin, setCryptoCoin] = useState<'bitcoin' | 'ethereum' | 'solana'>('bitcoin')
  const [cryptoAddress, setCryptoAddress] = useState('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')
  const [cryptoAmount, setCryptoAmount] = useState('')
  const [geoLat, setGeoLat] = useState('37.7749')
  const [geoLng, setGeoLng] = useState('-122.4194')

  // Customization & Vector States
  const [fgColor, setFgColor] = useState('#000000')
  const [bgColor, setBgColor] = useState('#ffffff')
  const [transparentBg, setTransparentBg] = useState(false)
  const [errorLevel, setErrorLevel] = useState<ErrorCorrectionLevel>('M')
  const [moduleShape, setModuleShape] = useState<ModuleShape>('square')
  const [eyeShape, setEyeShape] = useState<EyeShape>('square')
  const [margin, setMargin] = useState<number>(4)
  const [exportSize, setExportSize] = useState<number>(1024)
  const [downloadFormat, setDownloadFormat] = useState<ExportFormat>('svg')

  // Center Logo
  const [hasLogo, setHasLogo] = useState(false)
  const [selectedLogoPreset, setSelectedLogoPreset] = useState<string>('globe')
  const [customLogoUrl, setCustomLogoUrl] = useState<string>('')

  // Generated outputs
  const [svgOutput, setSvgOutput] = useState<string>('')
  const [pngPreviewUrl, setPngPreviewUrl] = useState<string>('')
  const [epsOutput, setEpsOutput] = useState<string>('')
  const [renderError, setRenderError] = useState<string | null>(null)
  const [copiedFormat, setCopiedFormat] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState('')

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Compute standard payload string
  const computedPayload = useMemo(() => {
    switch (inputType) {
      case 'url':
      case 'text':
        return textValue.trim()
      case 'wifi':
        return `WIFI:T:${wifiEncryption};S:${wifiSsid};P:${wifiEncryption === 'nopass' ? '' : wifiPassword};H:${wifiHidden ? 'true' : 'false'};;`
      case 'vcard':
        return [
          'BEGIN:VCARD',
          'VERSION:3.0',
          `FN:${vcardName}`,
          `ORG:${vcardOrg}`,
          `TITLE:${vcardTitle}`,
          `TEL;TYPE=CELL:${vcardPhone}`,
          `EMAIL:${vcardEmail}`,
          `URL:${vcardUrl}`,
          'END:VCARD'
        ].join('\n')
      case 'email':
        return `mailto:${emailTo}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`
      case 'phone':
        return `tel:${phoneTel.replace(/\s+/g, '')}`
      case 'sms':
        return `smsto:${smsPhone.replace(/\s+/g, '')}:${smsMessage}`
      case 'crypto':
        if (cryptoCoin === 'bitcoin') {
          return `bitcoin:${cryptoAddress}${cryptoAmount ? `?amount=${cryptoAmount}` : ''}`
        } else if (cryptoCoin === 'ethereum') {
          return `ethereum:${cryptoAddress}${cryptoAmount ? `?value=${cryptoAmount}` : ''}`
        }
        return `solana:${cryptoAddress}${cryptoAmount ? `?amount=${cryptoAmount}` : ''}`
      case 'geo':
        return `geo:${geoLat},${geoLng}?q=${geoLat},${geoLng}`
      default:
        return textValue
    }
  }, [
    inputType,
    textValue,
    wifiSsid,
    wifiPassword,
    wifiEncryption,
    wifiHidden,
    vcardName,
    vcardOrg,
    vcardTitle,
    vcardPhone,
    vcardEmail,
    vcardUrl,
    emailTo,
    emailSubject,
    emailBody,
    phoneTel,
    smsPhone,
    smsMessage,
    cryptoCoin,
    cryptoAddress,
    cryptoAmount,
    geoLat,
    geoLng
  ])

  // Payload safety analysis
  const safetyReport = useMemo(() => {
    return analyzePayloadSafety(computedPayload)
  }, [computedPayload])

  // Scan-reliability heuristics from the current settings
  const scanReliability = useMemo(
    () =>
      assessScanReliability({
        fgColor,
        bgColor,
        transparentBg,
        margin,
        errorLevel: hasLogo ? 'H' : errorLevel,
        hasLogo,
        payloadLength: computedPayload.length
      }),
    [fgColor, bgColor, transparentBg, margin, hasLogo, errorLevel, computedPayload]
  )

  const resetStyle = () => {
    setFgColor('#000000')
    setBgColor('#ffffff')
    setTransparentBg(false)
    setErrorLevel('M')
    setModuleShape('square')
    setEyeShape('square')
    setMargin(4)
    setHasLogo(false)
    setSelectedLogoPreset('globe')
    setCustomLogoUrl('')
  }

  // QR Vector Options
  const vectorOptions: QrVectorOptions = useMemo(() => {
    // If center logo is active, boost error correction level to 'H' (30% redundancy)
    const effectiveError = hasLogo ? 'H' : errorLevel
    return {
      text: computedPayload,
      errorCorrectionLevel: effectiveError,
      margin,
      size: 400,
      fgColor,
      bgColor,
      transparentBg,
      moduleShape,
      eyeShape,
      centerLogo: hasLogo ? {
        type: customLogoUrl ? 'custom' : 'preset',
        presetId: selectedLogoPreset,
        dataUrl: customLogoUrl
      } : undefined
    }
  }, [
    computedPayload,
    errorLevel,
    margin,
    fgColor,
    bgColor,
    transparentBg,
    moduleShape,
    eyeShape,
    hasLogo,
    selectedLogoPreset,
    customLogoUrl
  ])

  // Generate SVG, EPS, and PNG preview
  useEffect(() => {
    if (!computedPayload) {
      setSvgOutput('')
      setPngPreviewUrl('')
      setEpsOutput('')
      setRenderError('Please enter text or data to generate your QR code.')
      return
    }

    try {
      const svg = generateCustomSvg(vectorOptions)
      const eps = generateEps(vectorOptions)
      setSvgOutput(svg)
      setEpsOutput(eps)
      setRenderError(null)

      // Generate raster preview
      generateRasterDataUrl(vectorOptions, 'png', 1)
        .then(url => setPngPreviewUrl(url))
        .catch(err => {
          console.error(err)
        })
    } catch (err: any) {
      setRenderError(err?.message || 'Failed to generate QR code vector')
      setSvgOutput('')
      setPngPreviewUrl('')
      setEpsOutput('')
    }
  }, [computedPayload, vectorOptions])

  // Custom Logo file upload handler
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (event) => {
      if (typeof event.target?.result === 'string') {
        setCustomLogoUrl(event.target.result)
        setHasLogo(true)
      }
    }
    reader.readAsDataURL(file)
  }

  // Polite live-region message ("Copied", "Downloaded"), cleared after a moment
  const announce = (message: string) => {
    setStatusMessage(message)
    setTimeout(() => setStatusMessage(''), 3000)
  }

  // Master Download Action
  const handleDownload = async () => {
    if (!computedPayload) return

    const baseFileName = `qrcode-${Date.now()}`

    if (downloadFormat === 'svg') {
      const blob = new Blob([svgOutput], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${baseFileName}.svg`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      announce('Downloaded SVG file')
      return
    }

    if (downloadFormat === 'eps') {
      const blob = new Blob([epsOutput], { type: 'application/postscript;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${baseFileName}.eps`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      announce('Downloaded EPS file')
      return
    }

    // High-Res PNG or JPEG raster download
    try {
      const mime = downloadFormat === 'jpeg' ? 'jpeg' : 'png'
      const multiplier = Math.max(1, Math.round(exportSize / 400))
      const dataUrl = await generateRasterDataUrl(vectorOptions, mime, multiplier)
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = `${baseFileName}.${downloadFormat}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      announce(`Downloaded ${downloadFormat.toUpperCase()} image`)
    } catch (err) {
      console.error(err)
    }
  }

  // Clipboard Copiers
  const handleCopySvg = () => {
    if (!svgOutput) return
    navigator.clipboard.writeText(svgOutput)
    setCopiedFormat('svg')
    announce('Copied SVG markup to clipboard')
    setTimeout(() => setCopiedFormat(null), 2000)
  }

  const handleCopyEps = () => {
    if (!epsOutput) return
    navigator.clipboard.writeText(epsOutput)
    setCopiedFormat('eps')
    announce('Copied EPS code to clipboard')
    setTimeout(() => setCopiedFormat(null), 2000)
  }

  const handleCopyPngDataUrl = () => {
    if (!pngPreviewUrl) return
    navigator.clipboard.writeText(pngPreviewUrl)
    setCopiedFormat('dataUrl')
    announce('Copied PNG data URI to clipboard')
    setTimeout(() => setCopiedFormat(null), 2000)
  }

  const modeToggle = (
    <div className="flex items-center gap-3 rounded-xl bg-surface p-2.5 shadow-soft">
      <span className="text-xs font-medium text-dim">Mode:</span>
      <div className="flex gap-1.5">
        {([
          { id: 'single', label: 'Single QR', Icon: QrCodeIcon },
          { id: 'bulk', label: 'Bulk QR', Icon: Grid3x3 },
        ] as const).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => setMode(id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              mode === id ? 'bg-accent text-accent-fg shadow-xs' : 'text-dim hover:text-bright hover:bg-hover'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  )

  // If bulk mode, render the bulk generator
  if (mode === 'bulk') {
    return (
      <div className="space-y-6">
        {modeToggle}
        <Suspense fallback={<div className="text-center py-12 text-dim text-xs">Loading bulk generator...</div>}>
          <BulkQrGenerator />
        </Suspense>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {modeToggle}

      {/* ── Privacy line ──────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-surface px-3.5 py-2.5 text-xs shadow-soft">
        <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <p className="min-w-0 flex-1 basis-60 text-dim">
          <span className="font-semibold text-bright">Static, private QR codes.</span> Generated in your browser, never expire, no redirects, no tracking.
        </p>
        <ul className="flex flex-wrap gap-1.5" aria-label="Export formats">
          <li className="rounded-md bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-dim">SVG / EPS vector</li>
          <li className="rounded-md bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-dim">Transparent PNG</li>
        </ul>
      </div>

      {/* ── Input Type Selector Tabs ──────────────────────────────── */}
      <div
        role="group"
        aria-label="QR code content type"
        className="flex snap-x gap-1.5 overflow-x-auto rounded-xl bg-surface p-1.5 shadow-soft [scrollbar-width:thin]"
      >
        {[
          { id: 'url', label: 'URL / Link', icon: Globe },
          { id: 'text', label: 'Plain Text', icon: QrCodeIcon },
          { id: 'wifi', label: 'Wi-Fi Network', icon: Wifi },
          { id: 'vcard', label: 'vCard Contact', icon: CreditCard },
          { id: 'email', label: 'Email', icon: Mail },
          { id: 'phone', label: 'Phone', icon: Phone },
          { id: 'sms', label: 'SMS Message', icon: MessageSquare },
          { id: 'crypto', label: 'Crypto Address', icon: CreditCard },
          { id: 'geo', label: 'Location Map', icon: MapPin },
        ].map(item => {
          const Icon = item.icon
          const isActive = inputType === item.id
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setInputType(item.id as InputType)}
              className={`flex shrink-0 snap-start items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs font-medium rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                isActive
                  ? 'bg-accent text-accent-fg shadow-xs font-semibold'
                  : 'text-dim hover:text-bright hover:bg-hover'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>

      {/* ── Main Content Grid ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Data Payload & Vector Customization (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Section 1: Payload Input */}
          <SectionPanel title="1. QR Code Content & Safety Verification">
            <div className="space-y-4">
              {inputType === 'url' && (
                <div>
                  <TextInputField
                    label="Target Website URL"
                    value={textValue}
                    onChange={setTextValue}
                    placeholder="https://example.com/page"
                  />
                  <p className="text-[11px] text-dim mt-1.5">
                    Include the protocol (<code>https://</code>) for instant browser navigation when scanned.
                  </p>
                </div>
              )}

              {inputType === 'text' && (
                <div>
                  <TextAreaField
                    label="Text or Payload"
                    value={textValue}
                    onChange={setTextValue}
                    placeholder="Enter any text, raw data, or JSON payload..."
                    rows={4}
                  />
                  <div className="flex justify-between items-center text-[11px] text-dim mt-1.5">
                    <span>{textValue.length} characters</span>
                    <span>Supports UTF-8, emojis, and multiline text</span>
                  </div>
                </div>
              )}

              {inputType === 'wifi' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <TextInputField
                      label="Wi-Fi SSID (Network Name)"
                      value={wifiSsid}
                      onChange={setWifiSsid}
                      placeholder="MyOfficeWiFi"
                    />
                    <div>
                      <label htmlFor="qr-wifi-security" className="block text-xs font-medium text-dim mb-1.5">Security Type</label>
                      <select
                        id="qr-wifi-security"
                        value={wifiEncryption}
                        onChange={e => setWifiEncryption(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                        className="w-full bg-surface border border-border text-bright rounded px-3 py-2 text-xs focus:outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <option value="WPA">WPA / WPA2 / WPA3 (Recommended)</option>
                        <option value="WEP">WEP (Legacy)</option>
                        <option value="nopass">Open Network (No Password)</option>
                      </select>
                    </div>
                  </div>

                  {wifiEncryption !== 'nopass' && (
                    <TextInputField
                      label="Network Password"
                      value={wifiPassword}
                      onChange={setWifiPassword}
                      type="text"
                      placeholder="Enter network password"
                    />
                  )}

                  <label className="flex items-center gap-2 cursor-pointer text-xs text-dim hover:text-bright select-none pt-1">
                    <input
                      type="checkbox"
                      checked={wifiHidden}
                      onChange={e => setWifiHidden(e.target.checked)}
                      className="rounded border-border text-accent focus:ring-accent"
                    />
                    <span>Hidden SSID network</span>
                  </label>
                </div>
              )}

              {inputType === 'vcard' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <TextInputField
                      label="Full Name"
                      value={vcardName}
                      onChange={setVcardName}
                      placeholder="Jane Doe"
                    />
                    <TextInputField
                      label="Organization / Company"
                      value={vcardOrg}
                      onChange={setVcardOrg}
                      placeholder="Acme Corp"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <TextInputField
                      label="Job Title"
                      value={vcardTitle}
                      onChange={setVcardTitle}
                      placeholder="Product Architect"
                    />
                    <TextInputField
                      label="Phone Number"
                      value={vcardPhone}
                      onChange={setVcardPhone}
                      placeholder="+1 (555) 000-0000"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <TextInputField
                      label="Email Address"
                      value={vcardEmail}
                      onChange={setVcardEmail}
                      placeholder="jane@example.com"
                    />
                    <TextInputField
                      label="Website / Portfolio"
                      value={vcardUrl}
                      onChange={setVcardUrl}
                      placeholder="https://janedoe.me"
                    />
                  </div>
                </div>
              )}

              {inputType === 'email' && (
                <div className="space-y-3">
                  <TextInputField
                    label="Recipient Email"
                    value={emailTo}
                    onChange={setEmailTo}
                    placeholder="contact@company.com"
                    type="email"
                  />
                  <TextInputField
                    label="Subject (Optional)"
                    value={emailSubject}
                    onChange={setEmailSubject}
                    placeholder="QR Code Inquiry"
                  />
                  <TextAreaField
                    label="Message Body (Optional)"
                    value={emailBody}
                    onChange={setEmailBody}
                    placeholder="Write your email body..."
                    rows={3}
                  />
                </div>
              )}

              {inputType === 'phone' && (
                <div>
                  <TextInputField
                    label="Telephone Number"
                    value={phoneTel}
                    onChange={setPhoneTel}
                    placeholder="+1 (555) 000-0000"
                    type="tel"
                  />
                </div>
              )}

              {inputType === 'sms' && (
                <div className="space-y-3">
                  <TextInputField
                    label="Recipient Phone Number"
                    value={smsPhone}
                    onChange={setSmsPhone}
                    placeholder="+1 (555) 000-0000"
                    type="tel"
                  />
                  <TextAreaField
                    label="SMS Text Message"
                    value={smsMessage}
                    onChange={setSmsMessage}
                    placeholder="Type SMS text..."
                    rows={3}
                  />
                </div>
              )}

              {inputType === 'crypto' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="qr-crypto-coin" className="block text-xs font-medium text-dim mb-1.5">Cryptocurrency</label>
                      <select
                        id="qr-crypto-coin"
                        value={cryptoCoin}
                        onChange={e => setCryptoCoin(e.target.value as any)}
                        className="w-full bg-surface border border-border text-bright rounded px-3 py-2 text-xs focus:outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <option value="bitcoin">Bitcoin (BTC)</option>
                        <option value="ethereum">Ethereum (ETH)</option>
                        <option value="solana">Solana (SOL)</option>
                      </select>
                    </div>
                    <TextInputField
                      label="Requested Amount (Optional)"
                      value={cryptoAmount}
                      onChange={setCryptoAmount}
                      placeholder="0.05"
                    />
                  </div>
                  <TextInputField
                    label="Wallet Receiving Address"
                    value={cryptoAddress}
                    onChange={setCryptoAddress}
                    placeholder="1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa"
                  />
                </div>
              )}

              {inputType === 'geo' && (
                <div className="grid grid-cols-2 gap-3">
                  <TextInputField
                    label="Latitude"
                    value={geoLat}
                    onChange={setGeoLat}
                    placeholder="37.7749"
                  />
                  <TextInputField
                    label="Longitude"
                    value={geoLng}
                    onChange={setGeoLng}
                    placeholder="-122.4194"
                  />
                </div>
              )}

              {/* Safety Alerts */}
              {safetyReport.warnings.length > 0 && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-xs font-mono text-amber-900 dark:text-amber-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Safety Notice</span>
                  </div>
                  <ul className="list-disc list-inside space-y-0.5 text-[11px] text-amber-900 dark:text-amber-200">
                    {safetyReport.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Encoded Payload Inspector */}
              <div className="pt-2 border-t border-border">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-medium text-dim">Raw Encoded Payload:</span>
                  <CopyButton text={computedPayload} label="Copy Payload" />
                </div>
                <div className="p-2 bg-surface-dark border border-border rounded font-mono text-xs text-dim break-all select-all max-h-24 overflow-y-auto">
                  {computedPayload || '<Empty>'}
                </div>
              </div>
            </div>
          </SectionPanel>

          {/* Section 2: Vector Customization & Styling */}
          <SectionPanel
            title="2. Vector Shapes & Styling"
            action={
              <button
                type="button"
                onClick={resetStyle}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-dim transition-colors hover:bg-hover hover:text-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset style</span>
              </button>
            }
          >
            <div className="space-y-5">
              {/* Subsection: Shapes */}
              <div role="group" aria-labelledby="qr-style-shapes" className="space-y-3">
                <h3 id="qr-style-shapes" className="text-[11px] font-semibold uppercase tracking-wide text-dim">Shapes</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span id="qr-module-shape-label" className="block text-xs font-medium text-dim mb-1.5">Module Shape</span>
                    <div role="group" aria-labelledby="qr-module-shape-label" className="grid grid-cols-4 gap-1.5">
                      {[
                        { id: 'square', label: 'Square' },
                        { id: 'dots', label: 'Dots' },
                        { id: 'rounded', label: 'Rounded' },
                        { id: 'squircle', label: 'Squircle' },
                      ].map(s => (
                        <button
                          key={s.id}
                          type="button"
                          aria-pressed={moduleShape === s.id}
                          onClick={() => setModuleShape(s.id as ModuleShape)}
                          className={`px-2 py-1.5 text-xs font-medium rounded border transition-all text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                            moduleShape === s.id
                              ? 'bg-accent/20 border-accent text-bright font-semibold'
                              : 'bg-surface border-border text-dim hover:text-bright hover:bg-hover'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span id="qr-eye-shape-label" className="block text-xs font-medium text-dim mb-1.5">Corner Eye Style</span>
                    <div role="group" aria-labelledby="qr-eye-shape-label" className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'square', label: 'Square' },
                        { id: 'rounded', label: 'Rounded' },
                        { id: 'circle', label: 'Circle' },
                      ].map(e => (
                        <button
                          key={e.id}
                          type="button"
                          aria-pressed={eyeShape === e.id}
                          onClick={() => setEyeShape(e.id as EyeShape)}
                          className={`px-2 py-1.5 text-xs font-medium rounded border transition-all text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                            eyeShape === e.id
                              ? 'bg-accent/20 border-accent text-bright font-semibold'
                              : 'bg-surface border-border text-dim hover:text-bright hover:bg-hover'
                          }`}
                        >
                          {e.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Subsection: Colours */}
              <div role="group" aria-labelledby="qr-style-colors" className="space-y-3 border-t border-border/70 pt-4">
                <h3 id="qr-style-colors" className="text-[11px] font-semibold uppercase tracking-wide text-dim">Colours</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="qr-fg-hex" className="block text-xs font-medium text-dim mb-1.5">Pattern (Foreground)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        aria-label="Pattern colour picker"
                        value={fgColor}
                        onChange={e => setFgColor(e.target.value)}
                        className="h-8 w-10 p-0.5 border border-border rounded cursor-pointer bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      />
                      <input
                        id="qr-fg-hex"
                        type="text"
                        value={fgColor}
                        onChange={e => setFgColor(e.target.value)}
                        className="input-base font-mono text-xs flex-1 min-w-0"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5 gap-2">
                      <label htmlFor="qr-bg-hex" className="block text-xs font-medium text-dim">Background</label>
                      <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-dim hover:text-bright select-none">
                        <input
                          type="checkbox"
                          checked={transparentBg}
                          onChange={e => setTransparentBg(e.target.checked)}
                          className="rounded border-border text-accent focus:ring-accent"
                        />
                        <span className="font-medium">Transparent BG</span>
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        aria-label="Background colour picker"
                        value={bgColor}
                        disabled={transparentBg}
                        onChange={e => setBgColor(e.target.value)}
                        className={`h-8 w-10 p-0.5 border border-border rounded cursor-pointer bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          transparentBg ? 'opacity-40 cursor-not-allowed' : ''
                        }`}
                      />
                      <input
                        id="qr-bg-hex"
                        type="text"
                        value={transparentBg ? 'TRANSPARENT' : bgColor}
                        disabled={transparentBg}
                        onChange={e => setBgColor(e.target.value)}
                        className={`input-base font-mono text-xs flex-1 min-w-0 ${
                          transparentBg ? 'opacity-70 cursor-not-allowed font-semibold' : ''
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* Quick Themes */}
                <div>
                  <span className="block text-xs font-medium text-dim mb-2">Preset Color Themes</span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: 'Classic Ink', fg: '#000000', bg: '#ffffff', trans: false },
                      { label: 'Transparent Indigo', fg: '#4f46e5', bg: '#ffffff', trans: true },
                      { label: 'Cyber Dark', fg: '#38bdf8', bg: '#090d16', trans: false },
                      { label: 'Forest Green', fg: '#059669', bg: '#ecfdf5', trans: false },
                      { label: 'Transparent Crimson', fg: '#e11d48', bg: '#ffffff', trans: true },
                    ].map(preset => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setFgColor(preset.fg)
                          setBgColor(preset.bg)
                          setTransparentBg(preset.trans)
                        }}
                        className="px-2.5 py-1 text-[11px] font-medium rounded border border-border bg-surface hover:bg-hover text-dim hover:text-bright transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Subsection: Scan reliability */}
              <div role="group" aria-labelledby="qr-style-reliability" className="space-y-3 border-t border-border/70 pt-4">
                <h3 id="qr-style-reliability" className="text-[11px] font-semibold uppercase tracking-wide text-dim">Error correction &amp; quiet zone</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between items-center mb-1.5 gap-2">
                      <label htmlFor="qr-ecc" className="block text-xs font-medium text-dim">Error Correction</label>
                      {hasLogo && (
                        <span className="text-[11px] text-dim font-mono">Auto-locked to H (30%)</span>
                      )}
                    </div>
                    <select
                      id="qr-ecc"
                      value={hasLogo ? 'H' : errorLevel}
                      disabled={hasLogo}
                      onChange={e => setErrorLevel(e.target.value as ErrorCorrectionLevel)}
                      className="w-full bg-surface border border-border text-bright rounded px-3 py-2 text-xs focus:outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-70"
                    >
                      <option value="L">Level L (~7% redundancy - Highest density)</option>
                      <option value="M">Level M (~15% redundancy - Standard)</option>
                      <option value="Q">Level Q (~25% redundancy - High reliability)</option>
                      <option value="H">Level H (~30% redundancy - Max resilience for print)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="qr-margin" className="block text-xs font-medium text-dim mb-1.5">
                      Quiet Zone Margin ({margin} modules)
                    </label>
                    <input
                      id="qr-margin"
                      type="range"
                      min="0"
                      max="8"
                      step="1"
                      value={margin}
                      aria-describedby="qr-margin-hint"
                      onChange={e => setMargin(parseInt(e.target.value, 10))}
                      className="w-full accent-accent mt-2 cursor-pointer"
                    />
                    <p id="qr-margin-hint" className="mt-1 text-[11px] text-dim">The QR standard recommends 4 modules of empty border.</p>
                  </div>
                </div>
              </div>
            </div>
          </SectionPanel>

          {/* Quick FAQ / Vector Guide */}
          <div className="p-4 bg-surface shadow-soft rounded-xl text-xs space-y-2.5 font-sans">
            <h2 className="font-semibold text-bright flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              <span>Why Use Vector (SVG / EPS)?</span>
            </h2>
            <ul className="text-dim space-y-1.5 list-disc list-inside text-[11px] leading-relaxed">
              <li>
                <strong>SVG &amp; EPS</strong> scale infinitely with zero pixelation or blurriness — essential for billboard signage, packaging, stickers, and t-shirts.
              </li>
              <li>
                <strong>EPS (Encapsulated PostScript)</strong> is natively supported by Adobe Illustrator, InDesign, CorelDRAW, and high-end CMYK print presses.
              </li>
              <li>
                <strong>Transparent Background</strong> allows placing QR codes seamlessly over gradients, custom flyer templates, and dark user interfaces.
              </li>
            </ul>
          </div>
        </div>

        {/* Right Column: Live Vector Preview & Multi-Format Download (5 cols).
            First on small screens so the code is visible right under the tabs; sticky on wide screens. */}
        <div className="order-first lg:order-none lg:col-span-5 lg:self-stretch">
          <div className="lg:sticky lg:top-16 lg:-mx-1 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:px-1 lg:pb-1">
          <SectionPanel title="Live Preview & Vector Export">
            <div className="flex flex-col items-center justify-center p-3 sm:p-4 bg-surface-dark border border-border rounded-xl">
              {renderError ? (
                <div className="py-8 text-center text-xs text-rose-700 dark:text-rose-400 max-w-xs">
                  <p className="font-semibold mb-1">Rendering Notice</p>
                  <p className="text-dim">{renderError}</p>
                </div>
              ) : svgOutput ? (
                <div className="relative group">
                  <div
                    className="p-3 rounded-xl shadow-lg border border-border flex items-center justify-center transition-transform duration-200"
                    style={{
                      backgroundColor: transparentBg ? 'transparent' : bgColor,
                      backgroundImage: transparentBg
                        ? 'linear-gradient(45deg, #1e1e24 25%, transparent 25%), linear-gradient(-45deg, #1e1e24 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e1e24 75%), linear-gradient(-45deg, transparent 75%, #1e1e24 75%)'
                        : undefined,
                      backgroundSize: '16px 16px',
                      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px'
                    }}
                  >
                    {/* Render live SVG element (capped by viewport height on wide screens so the card fits) */}
                    <div
                      role="img"
                      aria-label="Live QR code preview"
                      className="h-36 w-36 sm:h-52 sm:w-52 lg:h-[min(14rem,26vh)] lg:w-[min(14rem,26vh)] flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                      dangerouslySetInnerHTML={{ __html: svgOutput }}
                    />
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-dim">
                  Generating vector preview...
                </div>
              )}

              {/* Status Metadata Badges */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-dim font-mono">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-accent" aria-hidden="true"></span>
                  <span>ISO/IEC 18004</span>
                </span>
                <span aria-hidden="true">•</span>
                <span>ECC: <strong className="text-bright">{hasLogo ? 'H (30%)' : errorLevel}</strong></span>
                <span aria-hidden="true">•</span>
                <span>{transparentBg ? 'Transparent' : 'Solid BG'}</span>
              </div>
            </div>

            <div className="mt-3">
              <QrScanHint result={scanReliability} />
            </div>

            {/* Export & Resolution Settings */}
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qr-format" className="block text-xs font-medium text-dim mb-1">Target Format</label>
                  <select
                    id="qr-format"
                    value={downloadFormat}
                    onChange={e => setDownloadFormat(e.target.value as ExportFormat)}
                    className="w-full bg-surface border border-border text-bright rounded px-2.5 py-1.5 text-xs focus:outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <option value="svg">SVG (Infinite Vector)</option>
                    <option value="eps">EPS (PostScript / Illustrator)</option>
                    <option value="png">PNG (Lossless Raster)</option>
                    <option value="jpeg">JPEG (Standard Image)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="qr-resolution" className="block text-xs font-medium text-dim mb-1">Resolution (Raster)</label>
                  <select
                    id="qr-resolution"
                    value={exportSize}
                    onChange={e => setExportSize(parseInt(e.target.value, 10))}
                    disabled={downloadFormat === 'svg' || downloadFormat === 'eps'}
                    aria-describedby="qr-resolution-hint"
                    className="w-full bg-surface border border-border text-bright rounded px-2.5 py-1.5 text-xs focus:outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    <option value={512}>512 × 512 px (Standard)</option>
                    <option value={1024}>1024 × 1024 px (HD Web)</option>
                    <option value={2048}>2048 × 2048 px (2K Print)</option>
                    <option value={4096}>4096 × 4096 px (4K Ultra Print)</option>
                  </select>
                </div>
              </div>
              <p id="qr-resolution-hint" className="text-[11px] text-dim">
                {downloadFormat === 'svg' || downloadFormat === 'eps'
                  ? 'Raster size applies to PNG/JPEG; SVG and EPS are vector and scale to any size.'
                  : 'Raster size applies to PNG/JPEG; SVG and EPS are vector.'}
              </p>

              {/* Primary Download Button */}
              <button
                type="button"
                onClick={handleDownload}
                disabled={!svgOutput}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-accent hover:bg-accent/90 text-accent-fg text-xs font-semibold rounded-lg shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download {downloadFormat.toUpperCase()} Vector / Image</span>
              </button>

              {/* Secondary Copy Buttons */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleCopySvg}
                  disabled={!svgOutput}
                  className="flex items-center justify-center gap-1.5 px-2 py-2 bg-surface hover:bg-hover border border-border text-bright text-xs font-medium rounded-lg transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  title="Copy raw Scalable Vector Graphics markup"
                >
                  {copiedFormat === 'svg' ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <FileCode className="w-3.5 h-3.5 text-dim" aria-hidden="true" />}
                  <span>{copiedFormat === 'svg' ? 'Copied SVG!' : 'Copy SVG'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyEps}
                  disabled={!epsOutput}
                  className="flex items-center justify-center gap-1.5 px-2 py-2 bg-surface hover:bg-hover border border-border text-bright text-xs font-medium rounded-lg transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  title="Copy Encapsulated PostScript EPS code"
                >
                  {copiedFormat === 'eps' ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Layers className="w-3.5 h-3.5 text-dim" aria-hidden="true" />}
                  <span>{copiedFormat === 'eps' ? 'Copied EPS!' : 'Copy EPS'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyPngDataUrl}
                  disabled={!pngPreviewUrl}
                  className="flex items-center justify-center gap-1.5 px-2 py-2 bg-surface hover:bg-hover border border-border text-bright text-xs font-medium rounded-lg transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  title="Copy Base64 Data URL"
                >
                  {copiedFormat === 'dataUrl' ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5 text-dim" aria-hidden="true" />}
                  <span>{copiedFormat === 'dataUrl' ? 'Copied URL!' : 'Copy URI'}</span>
                </button>
              </div>
              <p role="status" aria-live="polite" className="sr-only">{statusMessage}</p>
            </div>
          </SectionPanel>
          </div>
        </div>
      </div>
    </div>
  )
}
