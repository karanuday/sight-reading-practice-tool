# Piano practice tool

## Skill assignments

- **Execution** — Use Ponytail (`ponytail`) and Superpowers together. Start with `superpowers:using-superpowers` and choose the relevant planning, implementation, and verification skills. Keep changes small and reuse existing code.
- **Testing** — Use `adversarial-testing:adversarial-testing` in a fresh testing sub-agent. The tester reports defects and keeps the regression tests. The implementing agent handles fixes.
- **Design** — Use Impeccable (`impeccable`) for interface design, responsive layouts, and visual review.

## Independent regression tests

For new features and behavior changes, have a separate sub-agent write or update the regression tests in a fresh context (`fork_turns: "none"`). Give it only the expected behavior, a running app URL, and the test tooling and output location. Include defaults, edge cases, and what should happen when a user interrupts a flow.

The testing agent must draft tests from that brief before using the app. It may use the public UI, accessible names, screenshots, and observable output. Keep implementation files, diffs, prior tests, private selectors, and internal state out of its inputs. Use a separate test directory when the workspace is shared.

Run the checks against the app and, where practical, a temporary copy with a deliberate regression. Keep failures that reveal defects. Fix the app or clarify the requirement before changing an expectation. Run `npm test` and `npm run test:e2e` before reporting results, and note any coverage gaps.
