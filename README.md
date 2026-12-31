# Deep Doshi's portfolio

My personal site: robotics, self-driving perception, papers and patents, with a few things you can poke.

**Live site:** https://deepdoshi.com/

## Things to try

- **Playground:** three simulated robots, each run by a small neural network I trained from scratch. The physics runs live in your browser.
  - **Pick it up:** click to move the target and the arm carries the block there.
  - **Keep it up:** an arm keeps a ball in the air at the height you choose.
  - **Walk this way:** click the floor to send a four-legged robot there, or give it a shove.
- **Robot arm:** click a block to pick it up, then click where it should go. The arm uses real two-link inverse kinematics.
- **Teleoperation:** move over the picture to lead, and the bigger arm copies you.
- **Parking:** click a free spot and the car drives itself in.
- **Particle filter:** click anywhere to kidnap the robot, then watch it work out where it is.
- **Badminton:** click the court for a smash.
- **Photo:** hover or tap to turn the blocks into a photo.

The site follows your light or dark setting. With reduced motion turned on, the demos move only when you interact with them.

Physics by [MuJoCo](https://mujoco.org) and 3D graphics by [three.js](https://threejs.org). See the [open source notices](play/NOTICES.txt).
