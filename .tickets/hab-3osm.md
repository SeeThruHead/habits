---
id: hab-3osm
status: closed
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


## Notes

**2026-10-20T15:03:28Z**

Each page has props.ts with propsFrom(data, ui, ...) used by the shell and the stories; app/selectors.ts is gone; tabs and desk navigation come from app/pages.ts. Messages, Ui and update stay explicit per page: a generic registry would need casts because every page has its own Message and OutMessage.
