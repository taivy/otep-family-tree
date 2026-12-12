# Starter genealogy.json: review list

The first dataset ([data/genealogy.json](../../data/genealogy.json)) for issue #16. Polina, please check each item below. Tick it if it's right, or write the correction next to it.

## What's in it

- All 119 characters from the site cast lists (55 prologue, 64 epilogue). Each id is the name used in the old `/<world>/bloodlines/<name>.html` links, so every `?c=<name>` link resolves.
- 6 unnamed characters that the Colony and cave-system pages already list (for example "Hypericum's first partner"). Their ids are made up, because they have no page (see B1).
- 5 "Unknown" parents, following V1-02 (one known parent gets an Unknown partner).
- 18 unions. Birth parents only (V1-09). Adoptions go in section D for later.

**Where it came from.** Only two characters have profile pages with a relationships list: Foxglove and Rhinestone. Everything else comes from the group pages (Calabar's Former Group, Rhyolite's Former Group), the soul-songs page and the **writings**. The writings use unreliable first-person narrators, and I worked out who the narrator is from context. That's why so many items below are marked *inferred*.

Confidence: **stated** = a page says it outright. **inferred** = follows from the text but no page says it in so many words. **guess** = my best reading, likely to need fixing.

## A. Relations in the file: please confirm

### Prologue

| # | Relation | Confidence | Source |
|---|---|---|---|
| A1 | Azurite + Hypericum → Rhinestone, Quartz | stated | rhinestone.html |
| A2 | Hypericum + *Hypericum's first partner* → Indicolite | inferred | Unnatural Gardens: Indi's mother is Hypericum, and Indi "lost your father before you were born". Chronic Pain: "Hypericum's husband" died saving Basalt. Rhinestone's profile calls Indi his half-sister. |
| A3 | Olive is Indicolite's full sister (same union as A2) | **guess** | Rhinestone's profile calls Olive "his other half-sister". Which parent she shares isn't stated. I put her with Indi because Newmoon calls the sister who vanishes "your sister" when speaking to Indi. |
| A4 | Indicolite + Newmoon (partners, no children) | stated | rhinestone.html ("her partner Newmoon", Brother-In-Law) |
| A5 | *Stoat and Tigerlily's mother* + Unknown → Tigerlily, Stoat | inferred | The Colony page's unnamed entry plus A Mother's Song (narrated by Tigerlily: "My mother, my father, Stoat and I"). Their father is unnamed, so he's Unknown. |
| A6 | Tigerlily + Wisteria (partners) | inferred | A Mother's Song. Their two children died unnamed, so they aren't in the file (C2). |
| A7 | Stoat + Septoria (partners) | inferred | A Mother's Song, Chronic Pain. Their newborn died unnamed (C2). |
| A8 | Basalt + Raspberry → *Basalt and Raspberry's first son* | inferred | The Colony page's unnamed entry. Chronic Pain (narrated by Basalt) describes the son's death. |
| A9 | Wisteria + Unknown → Blackberry | inferred | Staying the Same (narrated by Wisteria): Blackberry is his son with a "new love" who isn't named. |

### Epilogue

| # | Relation | Confidence | Source |
|---|---|---|---|
| A10 | Binturong + Citrine → Anatase, Marigold, Calabar | stated | Sickness (narrated by Binturong: "Citrine is my soulmate", names the three children), Mother of All |
| A11 | Marigold + Unknown → Foxglove, Larkspur | stated (father unknown) | foxglove.html, Mother of All ("her one surviving child") |
| A12 | Calabar + Goathead → Ammonite, Carnelian | stated | calabar-group.html |
| A13 | Rhyolite is also a child of Calabar + Goathead | inferred | To My Son (Calabar to Rhyolite: "what I did to your father", "your father care for you"), And so, I Slept ("you almost threw your son down to be with him", about Goathead's fall) |
| A14 | Milkweed + **shared Unknown** → Cherry, Cinnamon | stated / inferred | calabar-group.html. rhyolite-group.html calls them Ametrine and Sumac's half-siblings, and in To My Son Calabar jokes that the two litters "had the same father". So one Unknown father is shared by A14 and A15. |
| A15 | Cattail + **shared Unknown** → Ametrine, Sumac | stated / inferred | Same as A14. If the shared parent is someone else (for example Weaver), say so. |
| A16 | Cinnamon + Rhyolite → Apple | inferred | soul-songs.html ("her partner, Rhyolite"), rhyolite-group.html ("Cinnamon became pregnant with Apple"), foxglove.html (Apple looks like Rhyolite) |
| A17 | Snowbell + Talc → Lavender | inferred | Sickness ("his beloved Snowbell", "the remaining child of Talc"), It's Not My Fault ("the other children from Snowbell's litter") |
| A18 | Onion + *Onion's first partner* (no children) | inferred | The unnamed entry on the cave pages |
| A19 | Ripple + Rambutan → *Ripple and Rambutan's first child* | inferred | The unnamed entry on the cave pages |
| A20 | *Albacore's dad* + Unknown → Albacore | inferred | The unnamed entry on the cave pages. His mother isn't named. |

## B. Choices about the data

- **B1. Ids for unnamed characters.** I made up `hypericum-first-partner`, `tigerlily-stoat-mother`, `basalt-raspberry-first-son`, `onion-first-partner`, `ripple-rambutan-first-child` and `albacore-dad`. Keep them, rename them, or drop them and use plain Unknown parents instead?
- **B2. Portraits.** The cast pages use toyhou.se image URLs. The data core only accepts site paths (like `/epilogue/foxgICON.png`), so only Foxglove and Rhinestone have portraits. Should the spec allow outside image URLs, or will portraits be copied into the site?
- **B3. Profile links.** These are only set for Foxglove and Rhinestone, the only profile pages that exist. Add the others as their pages go up.
- **B4. Site bug.** On the epilogue cast page, Badger links to `apple.html`.

## C. Known but not in the file (need a name, or are blocked by v1 rules)

- **C1. Larkspur's daughter.** In Sickness she's Binturong's great-granddaughter. She isn't named, and her other parent isn't given (Lavender?). Add her?
- **C2. Children who died unnamed:** Tigerlily and Wisteria's two, Stoat and Septoria's newborn, Snowbell's other children, Basalt and Raspberry's later two. Add them as unnamed people, or leave them out?
- **C3. Slab and Echinops:** Basalt and Raspberry's later children? Both appear in Chronic Pain, but nothing says so outright.
- **C4. Siblings whose parents are both unknown:** Wisteria and Septoria are brothers (A Mother's Song: "his brother and my sister"). Mantis, Pebble and Twig are siblings. Showing siblings needs a parent pair, which would be two Unknowns. Is that OK, or should we wait?
- **C5. Weaver's sister.** To My Son mentions "a tall man with his sister" and "his sister begged me to let him stay". Is she Milkweed or Cattail?
- **C6. Eudialyte and Mantis** were a couple, with no children named.

## D. Adoptive links, for later (V1-09)

- Foxglove adopted Apple. Rhyolite was Foxglove's adoptive father figure.
- Tigerlily raised Mantis, Pebble and Twig ("looking for my birth mother", Helpless).
- Kobb's "new many children, both adopted and blood" (And so, I Slept) seems to cross into the prologue cast (Salmon, Hypericum). I left it out and need your reading.
