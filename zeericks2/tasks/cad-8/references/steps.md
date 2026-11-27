## Idea
Place the spring pin on a hinge arm so that a two-spring drive meets factored static and holding torque margins with weak springs, stays within the stop rating with strong springs, and clears the structure over the travel.

## Deciding clause
NASA-STD-5017B 4.3.2 and Table 1 (pp.21, 23): static torque margin by Equation 4-1 above zero over the full range, with a safety factor on each torque chosen by the source of its data and by whether it is variable (FSv) or fixed (FSf). 4.3.1.1 (p.22): worst case. 4.3.4 (p.24): holding margin, disturbance as Tv, incidental torques not counted.

## Requirements
| Check | Weight | Typical incorrect answer |
|---|---:|---|
| `arm_part`: The answer is one flat arm on the hinge shaft with a spring pin hole. | 1 | Forgets the part, or splits it |
| `holes_edge`: Both holes keep the material around them that the notes require. | 1 | Trims the pin end too thin. |
| `static_margin`: The static torque margin is positive over the full travel. | 3 | Sizes the lever with unfactored resisting torques and loses static margin once factors apply. |
| `holding_margin`: The deployed holding torque margin is positive. | 2 | Checks only the driving margin and forgets holding against the deployed disturbance. |
| `stop_load`: The strongest springs stay within the stop rating. | 2 | Adds lever for margin using nominal springs and overloads the stop with strong springs. |
| `collar_clear`: The spring bodies clear the hinge collars over the travel. | 1 | Places the pin low and drags the spring body onto the hinge collars. |
| `travel_clear`: The arm clears the fixed structure over the travel. | 2 | Never swings the arm through its travel and hits the equipment box. |

## Gold's numbers
Weak springs (Fi 10.2, k 0.36). Required driving torque at angle t: 2.0 x 150 + 3.0 x harness(t) + 1.35 x 100 = 435 + 3 x harness(t) (1455 at 60). Holding: 3.0 x 350 = 1050 at 90. Stop: strong springs (13.8, 0.44) at 90 not more than 1950. Collars: spring axis at least 7 + 4 + 1 = 12 from the hinge axis. Reference pin (35.5, 9.0).
