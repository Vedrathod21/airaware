# Contributing Guidelines — AIRAWARE

Thank you for your interest in contributing to **AIRAWARE** (*Cloud Dynasty*)!

---

## How to Contribute

1. **Fork the repository** on GitHub (`Vedrathod21/airaware`).
2. **Clone your fork** locally:
   ```bash
   git clone https://github.com/<your-username>/airaware.git
   cd airaware
   ```
3. **Create a new branch** for your feature or fix:
   ```bash
   git checkout -b feat/your-feature-name
   ```
4. **Make your changes** cleanly within the modular architecture (`src/adapters/`, `src/middleware/`, `js/`, `docs/`).
5. **Test your changes** before committing:
   ```bash
   npm run build
   npm run lint
   npm test
   ```
6. **Commit your changes** with a clear, descriptive commit message.
7. **Open a Pull Request** describing the change, affected files, and test verification results.

---

## Code Guidelines

- Write clean, readable, and modular JavaScript/HTML/CSS following existing conventions.
- Add concise comments where scientific assumptions, calibration rules, or security invariants apply.
- Preserve **scientific transparency**: never present modeled, simulated, or satellite AOD data as direct regulatory ground-level PM2.5 measurements.
- Preserve **zero-trust security**: never expose private user PII or secrets, and validate any `firestore.rules` updates with `npm run lint`.
- Update documentation (`README.md`, `FAQ.md`, or `docs/`) when adding endpoints, data fields, or features.
- Always run `npm test` and `npm run lint` before submitting changes.

---

## Reporting Issues

Use GitHub Issues with the [`.github/ISSUE_TEMPLATE/bug_report.md`](.github/ISSUE_TEMPLATE/bug_report.md) template to report bugs, unexpected API behavior, or feature suggestions.

Thank you for helping make environmental intelligence accessible to everyone!
