# Archive Parity Desk

A small, offline educational desk for digital archivists learning how two independent parity blocks restore known missing bytes. This AI-assisted prototype uses synthetic catalog records; it is not a production backup or file recovery product.

## Try it (Windows, macOS or Linux)

1. Download this repository and extract the ZIP.
2. Double-click `index.html` (Chrome, Edge, Firefox or another current browser). No server, installation or network required.
3. The sample starts with six data blocks and D1/D4 marked missing. Click **Recover missing blocks**. The two blocks turn green, the original record appears, and both parity and exact reference checks pass.
4. Click **Export JSON evidence**. It contains the synthetic source bytes, original length, erasure positions, both parity blocks, recovered blocks, CRC-32 values and exact-byte result. Change the sample text or block count and encode again; add a third missing block to see the two-erasure bound.

Use only made-up text, not actual archive records. Maximum 192 UTF-8 bytes and 4–8 data blocks; the final block is zero padded and the original length is recorded.

## Engineering

A byte is a field element in GF(256) using polynomial 0x11D. Addition is bitwise XOR, multiplication is polynomial multiplication modulo 0x11D. For a column of bytes, P is their XOR; Q is the XOR of field products with distinct coefficients 1 through n. After subtracting the surviving contributions (XOR), the missing bytes x and y satisfy:

    x XOR y = S
    a*x XOR b*y = T

Therefore x = (T XOR b*S)/(a XOR b) and y = S XOR x. Since a and b differ, a XOR b is nonzero and invertible. For one missing byte, x = S, with Q providing a redundant check. For two erasures, all original bytes are mathematically determined provided the surviving data and parity are intact.

The demo retains a reference separately **only for checking the answer**. Reconstruction uses survivors and parity alone. It verifies both parity equations, compares all recovered bytes to the original (after trimming padding), and shows CRC-32 as an additional educational checksum. CRC-32 is not cryptographic. Erasure locations are known; arbitrary corruption and missing parity are not handled. If two blocks are missing and a survivor is corrupted, the equations can still yield a wrong answer that satisfies both parity checks, hence the separate synthetic reference test. This is an erasure-code demonstration, not a data security or integrity system.

## Source, build and tests

No npm dependencies. Node.js 18+ is needed only for source rebuild and automated tests.

```powershell
node build.cjs
node --test test.cjs
```

- `core.cjs`: field arithmetic, block splitting, dual parity, reconstruction, checksum.
- `app.js`: browser workflow and JSON evidence.
- `page.html`, `style.css`: UI template and styling.
- `build.cjs`: creates standalone `index.html` with all source embedded.
- `test.cjs`: 7 tests covering all 65,536 multiplications against an independent polynomial reduction oracle, all 255 nonzero inverses, 2,200 seeded erasure combinations, edge cases, malformed data, corruption detection, exact verification and a standard CRC test vector.

No accounts, network calls, uploads or real personal data. The browser export goes directly to a local download.
