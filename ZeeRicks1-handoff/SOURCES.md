# Sources

The operator supplies no documents. `zeericks1 setup` fetches from official addresses, records revision and hash, and ingests. Search results gave the revisions found on 2026-11-26; each is confirmed on the first page of the file before use.

## Fetched, hashed and ingested (2026-11-26)
| Standard | Address | Confirmed on page 1 | sha256 |
|---|---|---|---|
| NASA-STD-5020B | https://standards.nasa.gov/sites/default/files/standards/NASA/B/0/2021-08-06-nasa-std-5020b_final.pdf | Approved 2021-08-06 | see `../workspace/status/setup.json` |
| NASA-STD-5017B | https://standards.nasa.gov/sites/default/files/standards/NASA/B/2022-12-06-NASA-STD-5017B-Approved.pdf | Approved 2022-12-06 | same file |
| ECSS-E-HB-32-23A Rev.1 (handbook, second source) | https://ecss.nl/wp-content/uploads/2023/02/ECSS-E-HB-32-23A-Rev.1(6February2023).pdf | 6 February 2023 | same file |

## CAD design standards listed but not fetched
| Standard | Covers | Address | Note |
|---|---|---|---|
| NASA-STD-5020B | Threaded fastening systems | above | active; requirements marked TFSR |
| NASA-STD-5017B | Mechanisms, including springs and bearings | above | active; 90 requirements |
| ECSS-E-HB-32-23A Rev.1 | Threaded fasteners (handbook) | above | second source for 5020B; check current status |
| ECSS-E-ST-33-01C Rev.2 | Mechanisms | https://ecss.nl | free access not confirmed |
| MIL-HDBK-60 with notices | Fastener preload and tightening | https://everyspec.com/MIL-HDBK/MIL-HDBK-0001-0099/MIL-HDBK-60_19223/ | mirror site |
| FED-STD-H28B | Screw threads | https://everyspec.com/FED-STD/ | mirror site |
| NASA SP-8048, SP-8121, SP-8094 | Bearings, rotating shaft seals, valve parts (design criteria) | https://ntrs.nasa.gov (search the SP number) | older monographs |
| NASA RP-1228 | Fasteners | already in the library | |

Maker guides (second source only), from the maker's own site: Parker O-Ring Handbook ORD 5700 (the copies found were on third-party hosts; use parker.com), SKF catalogue (a SKF document is already in the library).

Do not use pirated or paid standards (ISO, DIN, SAE).

**What this limits.** CAD cases are built on what these cover: threaded joints and mechanisms first. The brief names the standard and revision, never the requirement number. The second source is a different document in the library.

## Books already in the library (the operator's)
| Book | Used for |
|---|---|
| Budynas and Nisbett, Shigley's Mechanical Engineering Design, 11th and 10th ed. ([McGraw Hill edition notes](https://www.mheducation.com/unitas/highered/changes/budynas-mech-engineering-design-11e.pdf)) | Machine element mechanics, loads, fatigue, transmissions |
| Machinery's Handbook Pocket Companion, 32nd ed. ([Industrial Press](https://books.industrialpress.com/9780831137328/machinerys-handbook-toolbox/)) | Fits, threads, manufacturing references |
| Wittel, Muhs, Jannasch, Voßiek, Roloff/Matek Maschinenelemente, 22nd ed. (German) | Machine element design with DIN/ISO terms; cross-check the edition behind a printed table |
| Barrett, Fastener Design Manual, NASA RP-1228 ([NTRS](https://ntrs.nasa.gov/citations/19900009424)) | Fastener context |
| SKF, [Bearing interfaces](https://cdn.skfmediahub.skf.com/api/public/0901d19680b37925/pdf_preview_medium/0901d19680b37925_pdf_preview_medium.pdf) | Maker evidence on fits and mounting |

## Firmware: the vendor documents are the standards
| Type | Found at an official address | Still to locate in setup |
|---|---|---|
| nano-matter | https://www.silabs.com/documents/public/errata/mgm240s-errata.pdf ; https://www.silabs.com/documents/public/data-sheets/efr32mg24-datasheet.pdf ; https://www.silabs.com/documents/public/reference-manuals/efr32xg24-rm.pdf | module datasheet; Arduino manual and schematic from docs.arduino.cc |
| psoc6-ai | https://www.infineon.com/assets/row/public/documents/30/49/infineon-psoc-6-mcu-cy8c62x8-cy8c62xa-datasheet-datasheet-en.pdf (002-23185) | architecture and register manuals; kit guide; sensor datasheets |
| uno-q | https://docs.arduino.cc/resources/datasheets/ABX00162-ABX00173-datasheet.pdf ; ES0499 on st.com | RM0456 (Rev 6 reported), STM32U585 datasheet |
| nucleo-h503rb | https://www.st.com/resource/en/errata_sheet/es0561-stm32h503cbebkbrb-device-errata-stmicroelectronics.pdf ; https://www.st.com/resource/en/user_manual/um3121-stm32h5-nucleo64-board-mb1814-stmicroelectronics.pdf | RM0492 (Rev 3 reported), datasheet, AN5711 |
| xg24-devkit | https://www.silabs.com/documents/public/user-guides/ug524-brd2601b-user-guide.pdf ; reference manual and datasheet as for nano-matter | EFR32MG24 errata, sensor and flash datasheets |

The box images also carry SDK headers, examples and sources: read those from inside the box. Shared firmware books are listed in `tasks/_shared/contract.md`; none were downloaded.
