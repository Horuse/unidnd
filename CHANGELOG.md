# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Breaking changes

- The `sortable` option of `list` and `grid` is removed. Use `placeAt` on the container.
- A disabled container now stops the drag of its own items too. Use `accepts={false}` to only refuse other items.

### Features

- `tryGetDnd` returns `undefined` outside a provider.
- `useDnd` gives the dragged item and the container under the drag.
- Drop events give the data of the origin and the target container.
- Drop events give the `kind` of the strategy, and `result` narrows by it. A custom strategy adds its types with `StrategyTypes`.
- `canDrop` limits the places of a container where an item can drop, for the pointer and the keyboard.
- `canDrag` stops the drag of items, or keeps them inside their container. `accepts` also takes a boolean.
- `canMoveTo` on the manager tells if `moveTo` accepts a target.
- `placeAt` lets the application choose where an item goes in a container.

### Fixes

- Disabled items no longer block scroll and text selection on touch screens.

## [v0.1.0] - 2026-12-10

First release. unidnd succeeds `@horuse/svelte-dnd` and has three packages: `@unidnd/core`, `@unidnd/dom` and `@unidnd/svelte`.

### Features

- Strategies decide the drop target: `list`, `grid`, `freeGrid` and `target`.
- Items move between containers with the pointer, touch and the keyboard, with screen reader announcements.
- Animated drops, placeholders and ghost. One `animation` option sets the durations, and reduced motion is respected.
- Replaceable collision detection, modifiers, sensors and `visuals`.
- Auto scroll near the edges of a container.
- `DndProvider`, `Droppable` and `Draggable` for Svelte 5.
