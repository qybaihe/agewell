# Validation and packaging

The installed WorkBuddy `skill-creator` scripts are used rather than a hand-written manifest format.

```bash
cd skills/kakisteps-workbuddy
node scripts/validate-fixtures.mjs
python3 /Applications/WorkBuddy.app/Contents/Resources/app.asar.unpacked/resources/builtin-skills/skill-creator/scripts/quick_validate.py .
python3 /Applications/WorkBuddy.app/Contents/Resources/app.asar.unpacked/resources/builtin-skills/skill-creator/scripts/package_skill.py . ../../dist/skills
shasum -a 256 ../../dist/skills/kakisteps-workbuddy.zip
```

Install by importing the ZIP in WorkBuddy or extracting the top-level `kakisteps-workbuddy` directory under `~/.workbuddy/skills/`.
