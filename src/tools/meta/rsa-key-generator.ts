import { lazy } from "react";
import type { ToolMeta } from "../tool-meta";

export const RSA_KEY_GENERATOR_META: ToolMeta = {
    slug: 'rsa-key-generator',
    name: 'RSA Key Generator',
    description: 'Generate RSA public and private key pairs securely in your browser.',
    category: 'crypto-tools',
    tag: 'crypto',
    toolComponent: lazy(() => import('../../components/tools/crypto-tools/RsaKeyGenerator')),
    keywords: [
        'rsa key generator',
        'generate rsa keys',
        'public private key generator',
        'pem generator',
        'rsa encryption keys'
    ],
    about: {
        summary: 'RSA Key Generator creates an RSA public and private key pair in your browser with the Web Crypto API and exports both as PEM text: the public key as SPKI (BEGIN PUBLIC KEY) and the private key as unencrypted PKCS#8 (BEGIN PRIVATE KEY). These are the standard formats that OpenSSL, Node.js, Java, Go and most JWT libraries read directly.',
        useCases: ['Generating keys for SSH', 'Testing asymmetric encryption algorithms', 'Creating JWT signing keys'],
        features: ['Selectable key size (1024, 2048, 4096 bits)', 'Outputs SPKI and PKCS#8 PEM formats', '100% client-side Web Crypto API']
    },
    isNew: true,
    status: 'stable',
    guide: {
      sections: [
        {
          "heading": "Which RSA key size should I use?",
          "paragraphs": [
            "Use 2048 bits as the minimum for new keys. NIST SP 800-57 rates 2048-bit RSA at about 112 bits of security and considers it acceptable through 2030. Pick 4096 bits for keys you plan to keep for many years, such as a long-lived signing key. Bigger keys cost speed: generating and signing with a 4096-bit key takes several times longer than with a 2048-bit key."
          ],
          "table": {
            "head": [
              "Key size",
              "Security strength",
              "Use it for"
            ],
            "rows": [
              [
                "1024 bits",
                "About 80 bits (too weak)",
                "Testing old systems only; never for new keys"
              ],
              [
                "2048 bits",
                "About 112 bits",
                "TLS, JWT RS256 signing, SSH and most APIs"
              ],
              [
                "4096 bits",
                "Above 128 bits",
                "Long-lived signing or encryption keys"
              ]
            ]
          }
        },
        {
          "heading": "How do I use the keys with OpenSSL, SSH and Node.js?",
          "paragraphs": [
            "Save the blocks as `public.pem` and `private.pem`. Inspect the private key with `openssl pkey -in private.pem -noout -text`, or derive the public key from it with `openssl pkey -in private.pem -pubout`.",
            "Sign and verify a file: `openssl dgst -sha256 -sign private.pem -out sig.bin file.txt`, then `openssl dgst -sha256 -verify public.pem -signature sig.bin file.txt`.",
            "For SSH, `ssh-keygen -i -m PKCS8 -f public.pem` prints the public key as an `ssh-rsa` line for `authorized_keys`. In Node.js, pass the PEM text to `crypto.sign`, `crypto.createPrivateKey` or a JWT library to sign RS256 tokens; the browser creates the key for RSA-OAEP, but the exported PEM holds a plain RSA key, so signing works too.",
            "The private key is not password protected. To add a passphrase, run `openssl pkey -in private.pem -aes256 -out private-encrypted.pem`."
          ]
        }
      ],
      "steps": [
        {
          "name": "Choose a key size",
          "text": "Pick 1024, 2048 or 4096 under Key Size (bits)."
        },
        {
          "name": "Generate the pair",
          "text": "Click Generate Key Pair. The button shows Generating... while the keys are created."
        },
        {
          "name": "Read the PEM outputs",
          "text": "Public Key (SPKI) and Private Key (PKCS#8) appear as PEM blocks."
        },
        {
          "name": "Keep the private key safe",
          "text": "The keys are not sent anywhere, so store the private key securely yourself."
        }
      ],
      "faqs": [
        {
          "question": "Which algorithm and parameters are used?",
          "answer": "RSA keys from the Web Crypto API with the RSA-OAEP key type, a SHA-256 hash and public exponent 65537."
        },
        {
          "question": "Which formats are produced?",
          "answer": "The public key is SPKI and the private key is PKCS#8. Both are PEM text with 64-character lines."
        },
        {
          "question": "Is 1024 bits enough?",
          "answer": "No. 1024-bit RSA is too small for new keys, so use 2048 or 4096."
        },
        {
          "question": "Are the keys sent to a server?",
          "answer": "No. The keys are generated in your browser."
        }
      ],
      "example": {
        "title": "Generate a 2048-bit key pair.",
        "input": "2048",
        "output": "A -----BEGIN PUBLIC KEY----- block (SPKI) and a -----BEGIN PRIVATE KEY----- block (PKCS#8). The keys differ on every run.",
        "inputLabel": "Key Size (bits)",
        "outputLabel": "Public and private PEM keys"
      }
    },
    seo: {
        title: 'RSA Key Generator: Free Online RSA Public & Private Key Pair | ToolBox4Devs',
        description: 'Generate an RSA key pair of 1024, 2048 or 4096 bits in PEM format (SPKI public key, PKCS#8 private key) with the Web Crypto API. Keys never leave your browser.',
    },
}
