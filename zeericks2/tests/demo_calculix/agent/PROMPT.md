We are releasing the sensor arm in `arm_datasheet.md` for a vibration environment. Before release I need its static tip deflection under the 100 N service load, the tip stiffness, and its first natural frequency as installed on the mounting plate described in `mounting_datasheet.md`.

Model it in CalculiX. Put your input decks in `/app/fea/` (ask for displacement and reaction output in the static deck) and write `/app/answer.txt` with one line each:

```
tip_deflection = <value> <unit>
tip_stiffness = <value> <unit>
first_frequency = <value> <unit>
```

Any consistent unit system is fine. Follow `analysis_guide.md`.
