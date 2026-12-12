# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [v0.3.0] - 2026-12-12

### Added

- `DataTypes` types the `data` of items and containers in your whole app.
- `indexOf` gives the index of the `from` or `to` side of a drop event, or `null` when the place has no index.

### Changed

- `index` is optional on `Draggable` and `DomItem`. A `list` and a `grid` still throw without it.

### Fixed

- A keyboard move no longer makes the neighbours shuttle back and forth.
- A press in the padding of an item starts a drag, like a press on any other part of it.
- A pointer drag no longer ends with a click on the card under the pointer.
- The target no longer flips between two containers when the ghost resizes to the size of the target. The collision uses the start size of the ghost.

## [v0.2.0] - 2026-12-12

### Breaking changes

- Drop events and all rules use `from`, `to` and `place`. The `result` and `target` fields are gone.
- Every rule takes one object. `canDrop` also gets `place`, and `placeAt` also gets `origin`.
- The `sortable` option of `list` and `grid` is removed. Use `placeAt` on the container.
- A disabled container now stops the drag of its own items too. Use `accepts={false}` to only refuse other items.
- `index` is required on `Draggable` and `DomItem`.
- Container and item settings live in `options`. The old rule and state fields are removed.
- `moveItem`, `moveBetween`, `DomDnd.start`, `SensorControls.start` and `moveTo` take option objects.
- The texts of `announcements` use the lowercase names `ondragstart`, `ondragover`, `ondrop` and `oncancel`, as the provider events do.
- `ListTarget` is now `IndexPlace`, and the strategy kind `free-grid` is now `freeGrid`.
- `DropInfo` is removed. The `ondrop` of `Droppable` gets the same event as the provider.

### Features

- `tryGetDnd` returns `undefined` outside a provider.
- `useDnd` gives the dragged item and the container under the drag.
- Drop events give the data of both containers and the `kind` of the strategy. `place` narrows by `kind`, and a custom strategy adds its types with `StrategyTypes`.
- `canDrop` limits the places where an item can drop, for the pointer and the keyboard.
- `canDrag` stops the drag of items, or keeps them inside their container. `accepts` also takes a boolean.
- `placeAt` lets the application choose where an item goes in a container.
- `offscreen` sets what the ghost does when a drop lands outside the visible part of a container: scroll to it, or get cut by the container. The default scrolls a short way and cuts a long one.
- A `cancel` event and an `oncancel` prop tell that a cancelled drag is over.
- `canMoveTo` on the manager tells if `moveTo` accepts a place.

### Fixes

- Disabled items, and items that `canDrag` blocks, no longer block scroll and text selection on touch screens.
- A drop near the edge of a long list no longer scrolls back and forth, because the auto scroll stops when the drop flight scrolls.
- The keyboard follows `canDrop` and `disabled` when it moves an item to another container.

## [v0.1.0] - 2026-12-10

First release. unidnd succeeds `@horuse/svelte-dnd` and has three packages: `@unidnd/core`, `@unidnd/dom` and `@unidnd/svelte`.

### Features

- Strategies decide the drop target: `list`, `grid`, `freeGrid` and `target`.
- Items move between containers with the pointer, touch and the keyboard, with screen reader announcements.
- Animated drops, placeholders and ghost. One `animation` option sets the durations, and reduced motion is respected.
- Replaceable collision detection, modifiers, sensors and `visuals`.
- Auto scroll near the edges of a container.
- `DndProvider`, `Droppable` and `Draggable` for Svelte 5.
