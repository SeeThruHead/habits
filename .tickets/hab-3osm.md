---
id: hab-3osm
status: open
deps: [hab-ro0s]
links: []
created: 2026-10-19T13:12:04Z
type: task
priority: 1
assignee: Shane Keulen
parent: hab-obx9
---
# Client: pages as modules with a page registry; stories reuse page props

Each page exports Model, Message, init, update, commands, propsFrom(data) and view. The shell derives Page, tabs, desk nav and Ui from a registry. app/selectors.ts deleted; stories/programs.ts uses propsFrom.

