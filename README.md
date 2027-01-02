# Deep Doshi's portfolio

I build AI for machines that move on their own: self-driving cars, sidewalk robots, industrial robots and AMRs. This is my personal site, with my work, patents and seven small robots you can try.

**Live site:** https://deepdoshi.com/

## Things to try

- **Playground:** seven simulated robots, each run by small neural networks I trained from scratch. Everything runs live in your browser.
  - **Think ahead:** a world model imagines hundreds of pushes, then makes the best one.
  - **Follow instructions:** pick an instruction for a robot arm, such as “put the gear on the block”. One network reads the words, looks at the bench and moves the arm.
  - **See it, then grab it:** an arm works from what its own camera shows it. Dim the lights or cover the lens and it waits until it’s sure.
  - **Find a way:** a rover gets through a moving crowd using only distance readings.
  - **Stay up:** a drone with no flight controller. Swat it or flip it over.
  - **Walk this way:** click the floor to send a four-legged robot there, or give it a shove.
  - **Play badminton:** take on a robot that learned the game in simulation.
- **One robot, several jobs:** pick an instruction and an industrial robot finds each part, imagines where it should go and moves it. Move a part and it changes its plan.
- **Driving end to end:** the car sees traffic and pedestrians, predicts how they’ll move and plans its own path. Send someone across, drop a cone or make another car brake.
- **Hearing an ambulance:** drive it around the block. The car hears it before it sees it.
- **Parking:** click a free space and the car drives itself in.

The site follows your light or dark setting. With reduced motion turned on, things move only when you interact with them.

Physics by [MuJoCo](https://mujoco.org) and 3D graphics by [three.js](https://threejs.org). See the [open source notices](play/NOTICES.txt).
