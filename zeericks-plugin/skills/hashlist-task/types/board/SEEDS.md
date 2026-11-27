# Board seeds

Check `zr ledger --type board` and each BOARD.md's excluded list first. Quote registers and values from the vendor document you name (document number and revision); never from memory.

| # | Seed | Boards | Observable, non-fakeable | Source to read |
|---|---|---|---|---|
| 1 | Reset cause reported wrong after a watchdog reset because the flags are read after HAL init cleared them, or never cleared so every later boot looks like a watchdog reset | all STM32 (NUCLEO, UNO Q's U585) | the firmware starves its own watchdog once per hidden command typed in; boot counts and causes must follow | STM32H503 reference manual RM0492 (RCC_RSR); STM32U585 RM0456 |
| 2 | Internal temperature reading wrong: uses typical slope instead of the factory calibration points in system memory, or ignores the VDDA ratio | NUCLEO (H503), UNO Q (U585), Nano Matter / xG24 (EFR32 has its own sensor and calibration in DEVINFO) | value within a physical room-temperature range on the bench; naive outside it | STM32H503 datasheet DS14053 (calibration address table); EFR32MG24 reference manual (EMU temperature, DEVINFO) |
| 3 | Window watchdog fed too early as well as too late after a clock change | NUCLEO | resets counted across a typed-in load change | RM0492 WWDG chapter |
| 4 | Flash write while executing from the same bank stalls the timing loop; a periodic output misses its period | UNO Q (two banks), NUCLEO | period of a timestamped heartbeat measured against an independent timer | RM0456 flash chapter (excluded on UNO Q unless the mechanism differs: check BOARD.md) |
| 5 | DMA buffer reused before transfer complete: corrupted block checksum under the bench's typed burst | NUCLEO (GPDMA linked lists) | checksum of typed data echoed back; the bench types it | RM0492 GPDMA; ST AN5593 (GPDMA) |
| 6 | Low-power wake-up from EM2/EM3 loses the RTC tick or UART char; reported uptime drifts vs wall clock | xG24, Nano Matter | uptime vs number of lines received at a known bench rate | Silicon Labs EFR32xG24 reference manual; AN0007 (energy modes) |
| 7 | External SPI flash on xG24: power-cut recovery of a log | xG24 | records counted after resets | MX25R8035F datasheet (on the kit), Silicon Labs xG24 Dev Kit user guide UG524 |
| 8 | PSoC 6 dual core: CM0+ and CM4 share a counter without IPC semaphore | PSoC 6 | final count of a typed-in number of increments | Infineon PSoC 6 architecture TRM (IPC); PDL docs |
| 9 | ADC oversampling and right-shift configured so a sum overflows at full scale | all with ADC | reading of the internal reference voltage within its datasheet range | each chip's reference manual ADC oversampler section |

## More sources
- Errata sheets: ST (STM32H503 ES0565-class documents, STM32U5 errata), Silicon Labs EFR32MG24 errata, Infineon PSoC 6 errata — search the vendor's documentation page for "errata" and the part number; use only items the board can show in serial text.
- Vendor community forums (ST Community, Silicon Labs Community, Infineon Developer Community) for real field bugs.
- Memfault Interrupt blog: https://interrupt.memfault.com/blog
