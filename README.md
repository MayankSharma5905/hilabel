# Hi_Label (prototype)
Prefer: use in mobile devices for the better Ui expirience.

Photograph a food label, hear it explained in your language, say your health issues, and hear what matters.

- `npm run dev`: use on this PC at http://localhost:3000
- `npm run dev:phone`: use from a phone on the same Wi-Fi (https is needed for the microphone; accept the certificate warning)
- `npm run dev:test`: same as `dev`, but saves every Sarvam answer in `.test-cache/` and reuses it, so repeating a check costs nothing. Test data only. Delete the folder to get fresh answers
- `npm test`: health rule tests
- `npm run compare`: compare the label readers on photos in `samples/`. Put the true text beside a photo (`a.jpg`, `a.txt`) for scoring
- `npm run check-flow -- photo.jpg`: live check of the running app; run it against `dev:test` to save credit, and against `dev` once before a release

Settings in `.env` (never commit it): `SARVAM_API_KEY`.

Every photo is read by `glm5.3-flash` and checked against `gemma4`. When they mostly disagree the photo is refused, because on blurry photos readers invent text.

The health rules in `lib/healthRules.ts` have not been reviewed by a doctor or dietitian. Do that before anyone relies on them.
