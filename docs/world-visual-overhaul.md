# Earnly World 2.5D visual overhaul

Work through one phase at a time. Review each phase in a furnished room at a phone viewport before expanding it. Use the existing isometric camera, grid, and item data. Keep graphics work independent of prices, ownership, multiplayer, and saved room layouts.

| Phase | Implementation prompt | Acceptance |
| --- | --- | --- |
| 1. Personal room shell | Give personal rooms an oak floor, dimensional walls, and trim that reads clearly from each camera angle. Reuse the room renderer for starter and featured room previews. | Verify floor selection and raised tiles, four-way rotation, doorway, and furniture placement at phone and desktop widths. |
| 2. Starter furniture | Redraw a set of everyday seats, tables, beds, shelves, plants, and rugs with beveled edges and contact shadows. Reuse each drawing for the room and catalog. | Compare item silhouettes, footprints, seat alignment and orientation with the original behavior. |
| 3. Full furniture catalog | Apply the approved style one collection at a time. Cover all color variants, wall items, appliances, seasonal pieces and interactive decor. Upgrade inventory and catalog previews alongside their room assets. | Audit every catalog item by ID and confirm its room sprite, thumbnail and preview use the same artwork. |
| 4. Public rooms | Redesign the Plaza, Hotel Lobby, Rooftop Lounge and Patio Hangout one room at a time. Use the new furniture consistently and keep each location distinct. | Check walkable paths, signs, exits, resident visibility and performance in crowded scenes. |
| 5. Spuds and pets | Update character rendering and idle, walk, seated and pet animations. Keep equipped items legible from every available view. | Exercise existing outfits, animations, seats and pets on mobile and desktop. |
| 6. Polish and device review | Review the whole World at phone width. Finish browser and catalog artwork, lighting consistency, and any remaining old drawings. | Run cross-browser checks, inspect a physical iPhone, and record before and after evidence for each collection and room. |

Phase 1 starts in the room renderer. Public room themes are reserved for Phase 4.
