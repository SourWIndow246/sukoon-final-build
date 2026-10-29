# Sukoon — production build

Sukoon is a family health app. It handles personal health information, so treat privacy, security and clinical-safety wording as requirements, not polish.

## Skills to use

Load the matching skill before starting each kind of work. If a stage does not apply to the task, skip it.

| Stage | Skills |
|---|---|
| New feature or large request | `superpowers:brainstorming` → `agent-skills:spec` → `superpowers:writing-plans` |
| Visual design | `ui-ux-pro-max:ui-ux-pro-max`, `ui-ux-pro-max:design-system`, `example-skills:frontend-design` |
| Animation and interaction | `ecc:motion-foundations`, `ecc:motion-patterns`, `ecc:motion-advanced`, `ecc:make-interfaces-feel-better` |
| Implementation | `ecc:react-native-patterns` (if Expo/React Native), `agent-skills:incremental-implementation`, `superpowers:test-driven-development` |
| Health data, auth, secrets | `ecc:healthcare-phi-compliance`, `agent-skills:security-and-hardening` |
| Accessibility | `ecc:accessibility` |
| End-to-end testing | `ecc:e2e-testing` |
| Bugs | `superpowers:systematic-debugging` |
| Before calling work done or releasing | `superpowers:verification-before-completion`, `agent-skills:shipping-and-launch` |

## Rules

- Get the design and plan approved before writing app code for a new feature.
- All colours, spacing, type and motion values come from the design system; no one-off values in screens.
- Animations respect the OS reduce-motion setting and stay smooth on mid-range Android phones.
- Never put API keys or server secrets in the app bundle or in `EXPO_PUBLIC_*` variables.
- Never commit `.env` files or production signing keys.
- Do not claim a feature works without running it or a test that exercises it; say what was not verified.
