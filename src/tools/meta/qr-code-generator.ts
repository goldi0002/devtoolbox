import { lazy } from "react"
import { ToolMeta } from "../tool-meta"

export const QR_CODE_GENERATOR_META: ToolMeta = {
  slug: 'qr-code-generator',
  name: 'QR Code Generator',
  category: 'generate-tools',
  tag: 'QR CODE',
  description: '100% Safe & Secure QR Code Generator. Create infinite vector QR codes (SVG, EPS) and high-res PNGs with transparent background, custom shapes, and zero tracking.',
  keywords: [
    'safe qr code generator',
    'secure qr code generator',
    'qr code vector generator',
    'eps qr code generator',
    'qr code generator eps vector',
    'vectorize qr code',
    'create vector qr code',
    'qr code svg generator',
    'qr code generator svg download',
    'qr generator svg',
    'qr code generator transparent',
    'transparent qr code generator',
    'qr code generator svg free',
    'qr code generator svg free download',
    'qr code generator png',
    'generate qr code png',
    'free qr code generator vector',
    'cod qr generator',
    'qr code generator',
    'create qr code',
    'url to qr code',
    'wifi qr code',
    'svg qr code generator',
    'png qr code',
    'free qr code maker',
    'offline qr code generator'
  ],
  status: 'stable',
  toolComponent: lazy(() => import('../../components/tools/generate-tools/QrCodeGenerator')),
  seo: {
    title: 'QR Code Generator: Free Online Vector QR Code (SVG, EPS) | ToolBox4Devs',
    description: 'Free QR code generator with vector SVG and EPS export for print, plus transparent PNG up to 4096 px. Static codes never expire and nothing is tracked.',
    extraKeywords: [
      'safe qr code generator',
      'secure qr code generator',
      'eps qr code generator',
      'qr code vector generator',
      'vectorize qr code',
      'create vector qr code',
      'qr code generator transparent',
      'transparent qr code generator',
      'qr code svg generator',
      'qr code generator svg download',
      'qr code generator eps vector',
      'generate qr code png',
      'qr code generator png',
      'free qr code generator vector',
      'cod qr generator',
      'vector qr code maker',
      'high resolution qr code',
      'client side qr code generator'
    ],
  },
  about: {
    summary: 'The Safe QR Code Generator creates 100% private, standards-compliant 2D Quick Response barcodes directly in your browser memory. Unlike shady QR services that redirect via tracked middleman links, ToolBox4Devs creates permanent, static QR codes that never expire. Export infinite vector SVG & EPS for print, high-resolution PNG with transparent background, and custom module shapes.',
    useCases: [
      'Exporting pure vector EPS & SVG files for Adobe Illustrator, InDesign, packaging, signage, and billboards',
      'Generating transparent background QR codes for dark UI themes, overlay flyers, and graphic templates',
      'Creating safe, static QR codes that encode your raw link directly without third-party redirect middleman tracking',
      'Generating instant one-tap Wi-Fi network login QR codes for offices, shops, and smart homes',
      'Creating digital vCard contact cards, email mailto, telephone shortcuts, and crypto wallet payment codes',
      'Exporting 4K (4096px) ultra-sharp PNG and JPEG rasters for physical merchandise and printing'
    ],
    features: [
      '100% Safe, private, and offline — runs exclusively in browser memory with zero tracking or redirects',
      'Lossless Vector exports: SVG and Encapsulated PostScript (EPS) compatible with Illustrator and CorelDRAW',
      'Transparent background support with live checkerboard preview for seamless graphic design placement',
      'Custom module shapes: Squares, Smooth Dots / Circles, Rounded Smooth, Squircles, and Diamonds',
      'Corner Eye Frame customization: Square, Rounded Smooth, and Circular Target eyes',
      'High-resolution PNG / JPEG raster exports from 512px up to 4096px 4K print-ready resolution',
      'ISO/IEC 18004 standards-compliant Reed-Solomon Error Correction Levels (L: 7%, M: 15%, Q: 25%, H: 30%)',
      'Preset payload builders: URL, Plain Text, Wi-Fi (WPA3/WPA2/Open), vCard Contact, Email, Phone, SMS, Crypto, Geo',
      'Direct one-click copy for Raw SVG markup, EPS vector code, and Base64 Data URL'
    ],
    notes: [
      'Static QR codes contain your data directly and will never expire or require subscriptions',
      'All vector and raster rendering is performed strictly in client-side memory'
    ],
    tip: 'Choose SVG or EPS export when sending files to a print shop or professional designer. Vector formats can be scaled to billboard size with zero loss in sharpness.'
  },
  guide: {
    sections: [
      {
        "heading": "SVG, EPS or PNG: which QR code format should I download?",
        "paragraphs": [
          "SVG and EPS are vector formats: the code is stored as shapes, so it stays perfectly sharp at any size, from a business card to a banner. PNG is a raster image made of pixels; it is the easiest to paste into documents, but enlarging it beyond its pixel size makes it blurry.",
          "Most print shops and Adobe Illustrator, CorelDRAW and InDesign workflows ask for EPS. SVG suits websites, Figma, Inkscape and Illustrator. The QR code itself holds your text or URL directly, with no redirect service in between, so it never expires and scans are not tracked."
        ],
        "table": {
          "head": [
            "Format",
            "Type",
            "Best for"
          ],
          "rows": [
            [
              "SVG",
              "Vector",
              "Websites, Figma, Inkscape, Illustrator; any size"
            ],
            [
              "EPS",
              "Vector (PostScript)",
              "Print shops, Illustrator, CorelDRAW, InDesign"
            ],
            [
              "PNG",
              "Raster, up to 4096 px, optional transparency",
              "Word, PowerPoint, email, social images"
            ]
          ]
        }
      },
      {
        "heading": "How do I make a QR code that scans reliably in print?",
        "paragraphs": [
          "Keep the quiet zone, the blank margin around the code; it is 4 modules by default here, which is what the QR standard asks for. Keep strong contrast, ideally dark modules on a light background, because many scanners struggle with inverted codes.",
          "Error correction lets a code survive damage: levels L, M, Q and H can restore about 7%, 15%, 25% and 30% of the code. M is the default; adding a centre logo switches to H automatically so the covered modules can be recovered. Longer content makes the code denser, so print a long URL larger, or shorten it first."
        ]
      }
    ],
    "steps": [
      {
        "name": "Choose what to encode",
        "text": "Pick a payload type: URL, plain text, Wi-Fi login, vCard contact, email, phone, SMS, crypto address or location."
      },
      {
        "name": "Enter the details",
        "text": "Fill in the fields. The QR code preview updates as you type."
      },
      {
        "name": "Style the code",
        "text": "Set colors, a transparent background, module and corner shapes, an optional center logo and the error correction level."
      },
      {
        "name": "Export",
        "text": "Download SVG or EPS for print, or PNG or JPEG up to 4096px for screens."
      }
    ],
    "faqs": [
      {
        "question": "Do these QR codes expire?",
        "answer": "No. They are static codes that contain your data directly, with no redirect service in between. They work for as long as the destination itself exists."
      },
      {
        "question": "Which format should I use for printing?",
        "answer": "SVG or EPS. Vector formats stay sharp at any size, from a business card to a billboard. Use PNG for websites and documents."
      },
      {
        "question": "What does the error correction level change?",
        "answer": "It sets how much of the code can be damaged or covered and still scan: L about 7%, M 15%, Q 25% and H 30%. Higher levels make the code denser. Use H when placing a logo in the center."
      },
      {
        "question": "Why will my QR code not scan?",
        "answer": "The usual causes are low contrast between the code and its background, inverted colors, a missing quiet margin around the code, or too much data for the printed size."
      }
    ],
    "example": {
      "title": "The payload a Wi-Fi QR code contains. Phones offer to join the network when they scan it.",
      "input": "Network: Office-Guest\nSecurity: WPA\nPassword: welcome2024",
      "output": "WIFI:T:WPA;S:Office-Guest;P:welcome2024;H:false;;",
      "inputLabel": "Wi-Fi details",
      "outputLabel": "Encoded payload"
    }
  },
}
