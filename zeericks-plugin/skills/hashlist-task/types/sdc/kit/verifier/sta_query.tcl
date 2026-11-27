# Reads the liberty files, the netlist and an SDC, then prints machine-readable lines:
#   CLOCK <name> <period> <rise> <fall> <source pins>
#   PATH <check name> <slack|NONE>
#   UNCONSTRAINED <count>
# Arguments come in environment variables (OpenSTA's command line takes a script only).
foreach lib [split $::env(Q_LIBS) ","] { read_liberty $lib }
read_verilog $::env(Q_NETLIST)
link_design $::env(Q_TOP)
if {[catch {read_sdc $::env(Q_SDC)} err]} { puts "SDC_ERROR [string map {"\n" " "} $err]" }
foreach clk [all_clocks] {
  set wf [get_property $clk waveform]
  set srcs {}
  catch { foreach p [get_property $clk sources] { lappend srcs [get_full_name $p] } }
  puts "CLOCK [get_name $clk] [get_property $clk period] [lindex $wf 0] [lindex $wf 1] [join $srcs ,]"
}
set f [open $::env(Q_PATHS) r]
while {[gets $f line] >= 0} {
  if {$line eq ""} continue
  lassign [split $line "\t"] name from to delay
  set cmd [list find_timing_paths -path_delay $delay]
  if {$from ne "*"} { lappend cmd -from [concat [get_pins -quiet $from] [get_ports -quiet $from]] }
  if {$to ne "*"} { lappend cmd -to [concat [get_pins -quiet $to] [get_ports -quiet $to]] }
  if {[catch {set paths [eval $cmd]} err]} { puts "PATH $name ERROR"; continue }
  if {[llength $paths] == 0} { puts "PATH $name NONE"; continue }
  puts "PATH $name [get_property [lindex $paths 0] slack]"
}
close $f
# Unconstrained endpoints: OpenSTA prints a warning with the count; report.py reads it.
puts "CHECK_SETUP_BEGIN"
check_setup -verbose -unconstrained_endpoints
puts "CHECK_SETUP_END"
exit
