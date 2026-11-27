# SDC seeds

Check `zr ledger --type sdc`. Each seed needs facts from two documents and has a setup and a hold side.

| # | Seed | The slip | Documents the solver must combine | Read |
|---|---|---|---|---|
| 1 | ADC or sensor with source-synchronous DDR output: data valid window given relative to its clock with min/max tCO and a duty-cycle spec | constrains rising edge only, or ignores duty cycle on the falling-edge capture (hold side) | device datasheet timing table + board trace and skew notes | Gangadharan & Churiwala, *Constraining Designs for Synthesis and Timing Analysis* (Springer, 2013), chapters on I/O and source-synchronous |
| 2 | Clock mux added for a low-power mode: two clocks drive the same registers through a glitch-free mux; the old SDC had one clock | `-asynchronous` instead of `-physically_exclusive`, hiding the mux's own paths; missing generated clocks at the mux output | change note + clock plan | AMD UG903 (Vivado constraints, clock groups); OpenSTA docs |
| 3 | Divided clock from a register (÷3 with 50 % duty via both edges) feeding a slow peripheral | `-divide_by 3` with the wrong edges; duty cycle wrong so half-cycle paths are wrong | RTL + clock plan | Cummings papers (sunburst-design.com/papers) on clock dividers |
| 4 | Multicycle path for an enable-qualified datapath that updates every 4th cycle | `-setup 4` without `-hold 3`, failing hold heavily or hiding it | RTL enable logic + change note | OpenSTA `set_multicycle_path` docs; UG903 multicycle examples |
| 5 | Board revision changes a forwarded output clock's trace length; output delays must change on both min and max | updates max only | board notes old vs new + device input setup/hold | any FPGA/ASIC I/O timing application note |
| 6 | Asynchronous FIFO between two clocks: gray-coded pointers need a max delay bound, not a plain false path | `set_false_path` between the clocks (too broad; probe catches a synchronous path between the same clocks elsewhere) | RTL (crossing structure) + clock plan | Cummings, "Simulation and Synthesis Techniques for Asynchronous FIFO Design" (SNUG 2002); "Clock Domain Crossing (CDC) Design & Verification Techniques Using SystemVerilog" (SNUG 2008) |

## Sources
- OpenSTA: https://github.com/parallaxsw/OpenSTA (doc/ and issues: what it does not support)
- OpenROAD and ORFS issues on SDC handling: https://github.com/The-OpenROAD-Project/OpenROAD/issues
- Synopsys/AMD/Intel public constraint guides (UG903, UG949; Intel Timing Analyzer cookbook) for the semantics of each command.
- Cummings's papers: http://www.sunburst-design.com/papers/
