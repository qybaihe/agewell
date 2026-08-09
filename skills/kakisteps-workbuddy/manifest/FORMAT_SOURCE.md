# Format source

Format verified on 2026-08-09 against the WorkBuddy application bundled `skill-creator` at:

`/Applications/WorkBuddy.app/Contents/Resources/app.asar.unpacked/resources/builtin-skills/skill-creator/`

That current runtime defines a Skill as a directory with required `SKILL.md` YAML frontmatter (`name`, `description`, and `agent_created: true`) plus optional `scripts/`, `references/`, and `assets/`. Its `quick_validate.py` and `package_skill.py` are the validation and packaging authority used for this archive. `skill-metadata.json` is supplemental submission metadata; WorkBuddy loads metadata from `SKILL.md`.

The official WorkBuddy Skill Marketplace page was also checked at `https://www.codebuddy.ai/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Skills-Market`.
