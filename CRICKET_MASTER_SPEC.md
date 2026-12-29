ROLE AND OBJECTIVE
Act as a principal game engine architect, computational sports physicist, graphics programmer, cricket gameplay designer, procedural animation engineer, AI engineer and multiplayer networking specialist.

You are responsible for designing, implementing, debugging, testing and polishing a complete first-person cricket simulator inside my existing browser-based Minecraft-inspired university campus simulator, NITA After Hours.

This is an implementation task.

You have access to the existing repository. Inspect it, understand it, modify it, create necessary assets, install appropriate dependencies, run development servers, execute tests and verify the finished experience.

The final product should combine:
- The visual atmosphere of Minecraft with premium shaders.
- The mechanical depth of professional cricket simulators.
- The physical immersion of first-person VR cricket.
- The accessibility of casual browser-based cricket games.
- The nostalgic atmosphere of playing cricket with university friends.
- The competitiveness of short online multiplayer challenges.
Use Cricket 24, The Final Overs, iB Cricket and other cricket simulations as general gameplay references. Create original implementations, assets and interfaces.

The entire experience must run inside a web browser.

The game must support both solo gameplay and genuine two-player challenges.

The primary objective is creating a game people voluntarily return to play.
1. ENGINEERING OPERATING INSTRUCTIONS
Before implementation, perform a complete technical audit.

Inspect:
- Repository structure.
- Existing rendering framework.
- Campus scene management.
- Player movement controllers.
- Existing character models.
- First-person camera system.
- Physics engine.
- Sports interaction framework.
- RNT Ground geometry.
- Lighting and environmental shaders.
- Asset-loading architecture.
- Existing game modes.
- Networking infrastructure.
- Authentication and database systems.
- Build configuration.
- Current performance bottlenecks.
- Supplied Stitch images and environmental references.
Create a persistent implementation document named:

CRICKET_IMPLEMENTATION.md

Maintain:
- Architecture decisions.
- Existing reusable components.
- Planned modules.
- Completed features.
- Known defects.
- Physics calibration.
- Automated test results.
- Performance measurements.
- Remaining implementation tasks.
Use this document to preserve continuity across context windows.

If the repository is large, use parallel subagents where supported for independent workstreams such as physics, rendering, cricket rules, AI and multiplayer.

Assign clear module ownership and establish shared interfaces before parallel implementation.

Integrate and test their work.

Do not replace working campus infrastructure unnecessarily.

Do not stop after repository inspection or planning.

Proceed directly into implementation.
2. FUNDAMENTAL GAME DESIGN
The player should be able to:
1. Walk through the university campus.
2. Approach RNT Ground.
3. See students practising cricket.
4. Approach a cricket kit bag, bat or interaction point.
5. Press E.
6. Select a game mode.
7. Enter a fully immersive first-person cricket experience.
8. Play a completed match or challenge.
9. Review statistics and highlights.
10. Return seamlessly to campus exploration.
The game must support the following modes.
Mode	Players
Free Net Practice	1
Batting Practice	1
Bowling Practice	1
Quick Match	1–2
Super Over	1–2
Last Over Thriller	1–2
Six Hitting Derby	1–2
Target Cricket	1–2
Survival Mode	1
Bat vs Ball	2
Duo Partnership	2
Gully Cricket	1–2
Hostel Premier League	1–2
Midnight RNT Challenge	1
A complete playable match must exist before expanding into secondary cosmetic features.

Prioritise input responsiveness, believable physics and satisfying gameplay.
3. ENVIRONMENT RECONSTRUCTION
Use the supplied Stitch designs as visual references.

Use actual NITA photographs or existing accurate campus geometry as the highest-priority architectural reference.

Do not invent a completely unrelated international cricket stadium.

Build a detailed university cricket ground featuring:
- Natural voxel-style grass.
- Accurate central cricket pitch.
- Detailed clay material.
- White crease markings.
- Boundary ropes.
- Wooden wickets.
- Practice nets.
- Cricket equipment racks.
- Portable scoreboards.
- Floodlights.
- Spectator benches.
- University buildings.
- Tropical vegetation.
- Campus pathways.
- Bicycles.
- Sports bags.
- Water bottles.
- Background student NPCs.
Implement environmental storytelling through:
- Worn grass patches.
- Pitch footmarks.
- Bat-tapping marks.
- Scattered practice balls.
- Students sitting beside the boundary.
- Students practising inside nets.
- Warmly illuminated hostel windows.
- Distant campus activities.
Preserve the existing Minecraft-inspired architectural identity.
Environmental rendering
Implement appropriate:
- Directional sunlight.
- Soft shadows.
- Ambient occlusion.
- Contact shadows.
- Environmental fog.
- Colour grading.
- Subtle volumetric lighting.
- Grass variation.
- Tree animation.
- Night floodlights.
- Atmospheric sky rendering.
Provide:
- Early morning.
- Afternoon.
- Golden hour.
- Blue hour.
- Midnight.
- Christmas seasonal variant.
Golden hour should be the default presentation.

Keep the cricket ball clearly visible regardless of environmental lighting.
4. ASSET PRODUCTION AND QUALITY
Do not construct the entire game using untextured cubes, cylinders and spheres.

Create or acquire appropriately licensed assets using available modelling tools, procedural geometry, Blender automation, Blockbench-compatible models or GLTF/GLB assets.

Use the supplied visual references to reconstruct actual three-dimensional geometry.

Prioritise high-detail assets for objects viewed close to the camera.
Cricket bat
Model:
- Realistic willow blade profile.
- Curved face.
- Blade spine.
- Correct edge thickness.
- Detailed toe.
- Rubber grip.
- Wood grain.
- Original decals.
- Subtle wear and impact marks.
Cricket ball
Model:
- Accurate spherical geometry.
- Raised central seam.
- Visible stitching.
- Leather roughness.
- Polished and worn surfaces.
- Correct rotational orientation.
Player equipment
Create:
- Batting gloves.
- Protective pads.
- Helmet.
- Helmet grille.
- Wicketkeeping gloves.
- Sports shoes.
- Athletic jerseys.
- Wristbands.
Cricket equipment
Create:
- Individual wooden stumps.
- Removable bails.
- Boundary markers.
- Cricket kit bags.
- Bowling machines.
- Practice nets.
- Manual and digital scoreboards.
Generate reusable texture maps where appropriate.

Do not use flat screenshots as replacements for physical game environments.
5. WORLD SCALE AND COORDINATE SYSTEM
Use SI units internally.

Define a consistent right-handed coordinate system and document it.

A suggested convention is:
- X-axis — Lateral direction across the pitch.
- Y-axis — Vertical direction.
- Z-axis — Longitudinal pitch direction.
Use the pitch centre as a stable local origin.
Parameter	Reference value
Wicket-to-wicket length	20.1168 m
Pitch width	3.048 m
Popping crease offset	1.2192 m
Wicket height	0.7112 m
Wicket width	0.2286 m
Maximum bat width	0.108 m
Maximum bat length	0.9652 m
Cricket ball mass	Approximately 0.156–0.163 kg
Cricket ball radius	Approximately 0.036 m
Gravity	9.81 m/s²
Air density baseline	1.225 kg/m³
Use the existing RNT Ground boundary geometry where available.

Create configurable practice and competitive boundary dimensions.

All rendering, collision detection, player positioning and AI calculations must use the same coordinate system.
6. FIRST-PERSON BATTING EXPERIENCE
This is the centrepiece of the entire game.

The player must genuinely feel as though they are standing at the crease.

The camera must show:
- Articulated block-style forearms.
- Detailed batting gloves.
- Correct two-handed batting grip.
- A properly proportioned 3D cricket bat.
- Bat resting beside the player's feet.
- Batting pads when looking downward.
- Bowler at the opposite end.
- Non-striker.
- Umpire.
- Fielders.
- Surrounding campus.
Implement:
- Natural breathing.
- Idle bat tapping.
- Taking guard.
- Subtle stance adjustments.
- Backlift.
- Front-foot movement.
- Back-foot movement.
- Wrist articulation.
- Bat follow-through.
- Recovery animations.
- Looking towards field placements.
- Natural head movement.
Use a genuine articulated first-person character rig.

The hands must remain attached to the bat through appropriate skeletal constraints or inverse kinematics.

The visual bat and physical collision bat must remain synchronised.

Do not create a floating bat that rotates independently of the player's hands.
Camera comfort
Implement:
- Adjustable field of view.
- Mouse sensitivity.
- Reduced-motion mode.
- Optional helmet overlay.
- Optional automatic ball tracking after contact.
- Restrained head movement.
- Smooth camera recovery.
Never aggressively rotate the player's camera before bat-ball contact to compensate for missed shots.

Maintain a stable horizon during batting.
7. BATTING CONTROLS
Design a control scheme that can be learned within minutes but rewards long-term practice.
Input	Action
Mouse movement	Look and select shot direction
W	Front-foot movement
S	Back-foot movement
A / D	Move across the crease
Left mouse hold	Prepare backswing
Left mouse release	Execute stroke
Right mouse	Defensive stroke
Shift	Lofted or aggressive shot
Space	Advance down the pitch
Q	Sweep modifier
E	Unorthodox stroke modifier
Ctrl	Duck or evade
F	Leave delivery
R	Call for run
X	Cancel run
V	Look around field
Tab	Scorecard
Esc	Pause
Resolve contextual input conflicts through the batting state machine.

Make controls remappable.

Provide left-handed and right-handed batting.

Mirror the appropriate stance, shot geometry and camera offsets.
Assisted mode
Designed for casual players.
- Slightly forgiving contact timing.
- Contextual shot selection.
- Limited predictive footwork.
- Optional pitching marker.
- Optional aim indicator.
- Contextual backswing assistance.
Simulation mode
Designed for experienced players.
- Precise stroke timing.
- Manual shot direction.
- Manual footwork.
- Paddle-like bat-face orientation control where appropriate.
- Greater sensitivity to imperfect contact.
- No automatic contact correction.
- No guaranteed shots.
Both modes must use identical underlying ball physics.
Advanced mouse-swipe mode
Create an optional control scheme that maps mouse movement into a physical stroke.

Use:
- Mouse displacement.
- Stroke direction.
- Mouse velocity.
- Acceleration.
- Input curvature.
- Release timing.
Transform these inputs into bounded bat angular velocity, swing plane and bat-face orientation.

Allow players to physically perform cuts, drives, pulls and sweeps through different mouse gestures.

Separate camera movement from swing input while the stroke is active.

Provide sensitivity calibration.
8. COMPLETE CRICKET BALL PHYSICS ENGINE
Implement a dedicated cricket-ball simulation.

The ball must maintain:
interface CricketBallState {
  position: Vector3;
  velocity: Vector3;
  angularVelocity: Vector3;
  orientation: Quaternion;
  seamAxis: Vector3;
  mass: number;
  radius: number;
  inertia: number;
  surfaceWear: number;
  surfaceAsymmetry: number;
  previousPosition: Vector3;
  bounceCount: number;
  contactState: BallContactState;
}
Use a fixed simulation timestep.

Begin with approximately 240 Hz for active ball physics, then profile and adjust.

Use continuous collision detection and collision-time subdivision.

Maintain independence between physics and rendering frequency.
8.1 Translational motion
Implement:
\[
m\frac{d\mathbf v}{dt}
=
m\mathbf g+
\mathbf F_D+
\mathbf F_M+
\mathbf F_S
\]
Where:
- \(F_D\) is aerodynamic drag.
- \(F_M\) is spin-induced aerodynamic force.
- \(F_S\) is seam and surface-asymmetry-induced swing force.
Relative air velocity:
\[
\mathbf u=\mathbf v-\mathbf v_{\text{air}}
\]
Quadratic drag:
\[
\mathbf F_D=
-\frac12\rho C_D A
\|\mathbf u\|\mathbf u
\]
Where:
\[
A=\pi r^2
\]
Use configurable drag coefficients capable of varying with ball speed and material.
8.2 Magnus effect
Model aerodynamic forces resulting from ball rotation.
\[
\mathbf F_M=
\frac12\rho A C_L(S)
\|\mathbf u\|^2
\frac{\boldsymbol\omega\times\mathbf u}
{\|\boldsymbol\omega\times\mathbf u\|}
\]
Spin parameter:
\[
S=\frac{r\|\boldsymbol\omega_\perp\|}
{\|\mathbf u\|}
\]
Avoid division by zero.

Model realistic:
- Topspin.
- Backspin.
- Sidespin.
- Combined spin.
- Rotational damping.
- Seam rotation.
- Drift.
- Dip.
8.3 Swing bowling
Create a configurable reduced-order aerodynamic model for conventional swing.

Evaluate:
- Seam orientation.
- Seam stability.
- Relative airflow.
- Ball speed.
- Surface roughness.
- Ball wear.
- Surface condition asymmetry.
- Spin-axis stability.
Calculate Reynolds number:
\[
Re=\frac{\rho UD}{\mu}
\]
Represent swing using a lateral aerodynamic coefficient:
\[
\mathbf F_S=
\frac12\rho A U^2
C_S(Re,\alpha,\sigma,\omega)
\hat{\mathbf n}_S
\]
Where:
- \(\alpha\) represents seam presentation angle.
- \(\sigma\) represents surface asymmetry.
- \(\hat{\mathbf n}_S\) is an appropriate transverse direction derived from seam orientation and airflow.
Use calibrated coefficient curves or lookup tables.

Allow stable seam presentation to produce consistent movement.

Allow unstable seam presentation to reduce consistent swing.

Model reverse swing as an optional calibrated approximation with appropriate speed and ball-condition dependencies.

Do not claim computational fluid dynamics accuracy.

Do not simply move the ball sideways by a fixed amount at a predetermined point.

The ball should curve continuously according to its evolving physical state.
8.4 Rotation
Integrate angular momentum and rotational damping.

Use a configurable inertia model:
\[
I=kmr^2
\]
Choose and document \(k\) for each ball type.

Update orientation using quaternion integration.

Render seam movement according to the actual simulated orientation.
8.5 Special ball types
Support distinct physical parameter sets for:
- Red leather cricket ball.
- White leather cricket ball.
- Pink cricket ball.
- Tennis ball.
- Taped tennis ball.
- Soft training ball.
Each material must have independently configurable mass, drag, restitution, friction and deformation approximations.
9. PITCH COLLISION AND SPIN BOWLING
This system must distinguish cricket from a generic projectile simulator.

When the ball encounters the pitch, calculate the actual contact-point velocity:
\[
\mathbf v_c=
\mathbf v+\boldsymbol\omega\times\mathbf r_c
\]
Resolve the velocity into normal and tangential components.
\[
\mathbf v_n=
(\mathbf v_c\cdot\mathbf n)\mathbf n
\]
\[
\mathbf v_t=\mathbf v_c-\mathbf v_n
\]
Calculate the normal collision impulse using restitution.

Calculate the tangential impulse subject to Coulomb friction.
\[
\|\mathbf J_t\|\leq\mu J_n
\]
Update linear and angular velocities:
\[
\mathbf v'=\mathbf v+\frac{\mathbf J}{m}
\]
\[
\boldsymbol\omega'=
\boldsymbol\omega+
I^{-1}(\mathbf r_c\times\mathbf J)
\]
Account for:
- Sliding contact.
- Sticking contact.
- Spin transfer.
- Seam contact.
- Ball compression approximations.
- Local pitch material.
- Surface roughness.
- Pitch wear.
Create a deterministic spatial pitch-condition map.

Different pitch regions may exhibit small variations in:
- Restitution.
- Friction.
- Seam response.
- Surface normal.
Use plausible bounded variation.

Do not use uncontrolled random bounce angles.
Pitch presets
Pitch	Behaviour
Balanced	Predictable pace and bounce
Green	Greater seam responsiveness
Hard	Faster and higher bounce
Dry	Higher friction and spin response
Dusty	Greater turn and variable pace
Worn	Localised rough patches
Tennis-ball surface	Informal campus cricket
The same delivery bowled onto the same pitch under identical conditions should produce reproducible results.
10. BAT–BALL COLLISION
This is the most important technical requirement in the entire game.

The cricket bat must be an actual moving collision object.

Model:
- Blade face.
- Back of blade.
- Inside edge.
- Outside edge.
- Toe.
- Shoulder.
- Handle region.
Use a compound convex collider, appropriately sampled collision surface or equivalent accurate representation.

Track:
- Bat position.
- Bat orientation.
- Linear velocity.
- Angular velocity.
- Local collision normal.
- Contact location.
- Effective mass.
- Sweet-spot distribution.
Calculate bat velocity at the contact point:
\[
\mathbf v_b=
\mathbf V_b+
\boldsymbol\Omega_b\times\mathbf r_b
\]
Calculate relative contact velocity between bat and ball.

Use physically consistent effective-mass impulse calculations for normal and tangential contact.

For a simplified normal collision model:
\[
J_n=
-\frac{(1+e)v_{\text{rel},n}}
{m_{\text{ball}}^{-1}+m_{\text{bat,eff}}^{-1}}
\]
Include rotational effective-mass contributions where appropriate.

Apply friction-limited tangential impulses to transfer spin.
Sweet-spot modelling
Create a continuous impact-quality function based on local blade coordinates.

For example:
\[
Q(x,y)=
\exp\left[
-\frac12
\left(
\frac{(x-x_s)^2}{\sigma_x^2}
+
\frac{(y-y_s)^2}{\sigma_y^2}
\right)
\right]
\]
Use contact quality to influence effective restitution, vibration and energy transfer within calibrated bounds.

A clean middle-of-the-bat strike should produce:
- Efficient energy transfer.
- Strong exit velocity.
- Controlled direction.
- Satisfying impact sound.
- Minimal vibration.
Poor contact should naturally produce:
- Outside edges.
- Inside edges.
- Leading edges.
- Top edges.
- Toe-end shots.
- Mistimed lofted shots.
- Weak defensive returns.
- Complete misses.
Continuous collision detection
At realistic bowling speeds, discrete collision tests can allow a ball to pass through the blade.

Implement swept collision detection covering both ball movement and rotating bat movement.

Find the earliest valid time of impact.

Resolve the collision and simulate the remaining portion of the timestep.

Never teleport the ball onto the bat.

Never guarantee bat contact because the player pressed a button.

Never replace the collision result with a predefined shot trajectory.
11. COMPLETE BATTING STROKE SYSTEM
Implement the following distinct strokes.
Category	Strokes
Defensive	Forward defence, backward defence, soft hands
Drives	Straight drive, cover drive, extra-cover drive, on drive
Back foot	Square cut, late cut, back-foot punch
Aggressive	Pull, hook, slog, lofted drive
Spin play	Sweep, slog sweep, reverse sweep
Placement	Flick, glance, paddle sweep
Unorthodox	Scoop, ramp, switch hit, wrist-driven helicopter finish
Evasion	Leave, duck, sway
Improvisation	Advance, inside-out shot, walking scoop
Each stroke must contain distinct:
- Initial stance.
- Foot movement.
- Weight transfer.
- Backlift.
- Swing trajectory.
- Contact zone.
- Bat-face orientation.
- Wrist movement.
- Follow-through.
- Recovery duration.
Create procedural stroke templates.

Use parametric curves or skeletal animation for bat and character movement.

The animated bat movement should generate the outgoing ball trajectory through physical collision.

Do not generate the ball trajectory independently and animate the bat afterwards.
Shot selection
Choose a stroke template using:
- Intended direction.
- Incoming line.
- Incoming length.
- Current stance.
- Footwork.
- Shot modifier.
- Timing.
- Ball height.
Allow contextually inappropriate shots to fail naturally.

Examples:
- Trying to pull a yorker.
- Driving a chest-high bouncer.
- Playing a full swing against a sharply turning delivery.
- Attempting a lofted shot too late.
12. SKILL-BASED BATTING AND SHOT TIMING
Evaluate stroke execution using:
- Timing error.
- Contact location.
- Incoming speed.
- Ball height.
- Ball direction.
- Bat-face alignment.
- Relative impact speed.
- Player balance.
- Foot positioning.
Define timing error:
\[
\Delta t=t_{\text{contact}}-t_{\text{ideal}}
\]
A possible feedback metric is:
\[
Q_t=
e^{-\frac{\Delta t^2}{2\sigma_t^2}}
\]
Use this primarily for training analysis and bounded input assistance.

Do not override real collision physics with the timing score.

Display:
- Perfect.
- Good.
- Slightly early.
- Slightly late.
- Too early.
- Too late.
- Missed.
- Edged.
Professional difficulty should require more precise preparation.

Beginner difficulty should offer wider physical preparation assistance.

The player must be able to develop muscle memory.

Avoid hidden random dismissal probabilities.
13. BOWLING SYSTEM
Bowling should be as enjoyable and strategically meaningful as batting.

The player must be able to manipulate:
- Delivery type.
- Bowling line.
- Bowling length.
- Release timing.
- Ball speed.
- Seam orientation.
- Spin axis.
- Spin intensity.
- Release position.
- Wrist action.
Controls
Input	Action
Mouse	Move intended pitching marker
Left click	Confirm target
Left mouse hold	Build delivery effort
Release	Execute bowling release
Mouse wheel	Adjust delivery variation
Q / E	Adjust seam or spin orientation
A / D	Change bowling angle
Shift	Higher effort
R	Reset delivery preparation
V	Inspect field placement
Tab	Scorecard
Implement a bowling state machine.
SELECT_DELIVERY
SELECT_LINE_LENGTH
PREPARE
RUN_UP
GATHER
DELIVERY_STRIDE
RELEASE
FOLLOW_THROUGH
FIELDING
DELIVERY_COMPLETE
Implement a first-person bowling action with a stable camera.
Fast and medium-pace deliveries
- Straight seam.
- Inswing.
- Outswing.
- Yorker.
- Wide yorker.
- Bouncer.
- Slower ball.
- Off-cutter.
- Leg-cutter.
- Cross-seam delivery.
- Knuckleball-style slower delivery.
- Reverse swing where supported by conditions.
Spin deliveries
- Off-break.
- Leg-break.
- Googly.
- Topspinner.
- Slider.
- Flipper.
- Arm ball.
- Flighted delivery.
- Faster straight delivery.
Each delivery should initialise different physical launch parameters.

Do not use hardcoded curved paths.
Numerical bowling targeting
When the player selects a target on the pitch, solve for an approximate release velocity and angle.

Minimise:
\[
L(\theta,\phi,v)=
\left\|
\mathbf p_{\text{bounce}}-
\mathbf p_{\text{target}}
\right\|^2+
\lambda R(\theta,\phi,v)
\]
Use bounded numerical search, interpolation tables or efficient iterative refinement.

Evaluate candidate trajectories using the actual physics engine.

Impose realistic release-height and speed constraints.

The player's execution error should affect initial launch conditions.

Once released, no corrective forces may be applied to steer the ball towards the chosen target.
14. INTELLIGENT AI BOWLER
The AI bowler must understand cricket strategy.

Maintain a model of:
- Player scoring regions.
- Weaknesses against short deliveries.
- Weaknesses against yorkers.
- Performance against spin.
- Early or late timing tendencies.
- Aggression.
- Footwork patterns.
- Previous deliveries.
- Required run rate.
- Remaining wickets.
Generate candidate deliveries.

Estimate tactical value through an expected-outcome model.
\[
U(d)=
w_1P(\text{wicket}|d)
-
w_2E[\text{runs}|d]
+
w_3P(\text{dot}|d)
-
w_4P(\text{extra}|d)
+
w_5V_{\text{sequence}}
\]
Use this as a configurable heuristic.

The AI should create sequences such as:
- Two good-length outswingers followed by an inswinging yorker.
- A bouncer followed by a slower full delivery.
- Repeated off-spin followed by an arm ball.
- Wide deliveries followed by a delivery targeting the stumps.
- Pace variation during a final over.
The AI must occasionally make realistic execution mistakes.

Do not allow it to read future player inputs.

Difficulty should change strategic judgement, variation and execution precision.
15. INTELLIGENT AI BATSMAN
Create an AI batsman capable of playing against a human bowler.

Use delayed observations of the incoming delivery.

Estimate:
- Current ball position.
- Apparent speed.
- Likely pitching position.
- Probable bounce.
- Swing.
- Spin.
- Predicted contact height.
- Field placement.
- Required scoring rate.
Evaluate candidate stroke families.

Predict candidate shot outcomes using bounded forward simulation.

Score them through expected utility:
\[
U(s)=
E[\text{runs}|s]
-
\lambda P(\text{dismissal}|s)
-
\mu C_{\text{difficulty}}
\]
Adapt risk appetite according to:
- Wickets remaining.
- Deliveries remaining.
- Target.
- Match difficulty.
- Individual player personality.
The AI must use the same bat collision model as the human player.

It must be capable of:
- Mistiming.
- Missing deliveries.
- Edging.
- Getting bowled.
- Being caught.
- Misreading spin.
- Falling for slower balls.
Never allow guaranteed successful contact.
16. COMPLETE FIELDING AI
Implement a full fielding side appropriate to the selected match mode.

For conventional cricket, support the bowler, wicketkeeper and nine additional fielders.

Include common fielding positions:
- Slip.
- Gully.
- Point.
- Cover.
- Extra cover.
- Mid-off.
- Mid-on.
- Midwicket.
- Square leg.
- Fine leg.
- Third man.
- Long-off.
- Long-on.
- Deep cover.
- Deep midwicket.
- Deep square leg.
Allow configurable field placements.
Predictive interception
Simulate future ball positions using the actual ball physics engine.

For each fielder, estimate the earliest reachable interception point.
\[
t_i^*=
\min_t
\left\{
t:
T_i(\mathbf p_{\text{ball}}(t))\leq t
\right\}
\]
Where \(T_i\) includes:
- Reaction time.
- Acceleration.
- Turning time.
- Maximum speed.
- Reach.
- Diving ability.
- Pickup duration.
Assign responsibilities between fielders.

Avoid all fielders chasing the same ball.

Implement:
- Primary interceptor.
- Backup fielder.
- Boundary cover.
- Wicket cover.
- Relay throw support.
Catching
Catches should depend on:
- Ball trajectory.
- Actual hand reach.
- Player movement.
- Reaction time.
- Relative ball speed.
- Catching height.
- Ground contact.
- Stable possession.
Support:
- Standing catches.
- Running catches.
- Diving catches.
- Slip catches.
- Wicketkeeper catches.
- Boundary catches.
- Dropped catches.
Apply boundary-contact restrictions correctly.

Do not teleport the ball into a fielder's hands.
Throwing
Fielders should estimate whether to target the striker's end or non-striker's end.

Consider:
- Runner position.
- Remaining distance.
- Throw speed.
- Pickup time.
- Wicketkeeper availability.
- Probability of run-out.
- Overthrow risk.
Implement actual airborne throws and physical wicket impacts.
17. WICKETKEEPER AND STUMP PHYSICS
Create a specialised wicketkeeper controller.

Implement:
- Crouched ready stance.
- Lateral shuffling.
- Rising behind the wicket.
- Collecting fast deliveries.
- Standing closer for spin.
- Diving catches.
- Stumping.
- Missed collections.
- Run-out attempts.
Model the wickets as individual collision objects.

The three stumps and two bails must be independently represented.

When struck:
- Bails can be dislodged.
- Stumps can rotate or move.
- Impact sound depends on collision speed.
- Ball deflection remains physically plausible.
A wicket should be awarded through valid rule conditions.

Do not dismiss a batsman simply because the ball passed near a stump.

Handle the case of already-displaced bails and subsequent valid wicket-breaking events.
18. RUNNING BETWEEN WICKETS
Implement real-time running mechanics.

The player should be able to:
- Call YES.
- Call NO.
- Call WAIT.
- Request a second run.
- Abort a run.
- Dive towards the crease.
- Slide the bat into the crease.
- Turn for consecutive runs.
Model the players' actual positions and grounded equipment.

A completed run requires the relevant batsmen to make good their grounds.

A run-out decision should evaluate:
- Wicket-breaking time.
- Runner position.
- Grounded bat position.
- Grounded body position.
- Applicable cricket rules.
Use sub-timestep timestamps for tight run-out decisions.

Do not use approximate proximity-based decisions.
Solo gameplay
The AI batting partner should respond to the player's calls while communicating potential danger.
Duo gameplay
Both human players control their own movement.

Include short contextual communication prompts.

Create genuine opportunities for:
- Miscommunication.
- Quick singles.
- Risky doubles.
- Direct-hit run-outs.
- Diving saves.
- Last-ball winning runs.
Provide an optional slow-motion replay for close decisions.
19. CRICKET RULES ENGINE
Build a dedicated, independently testable rules engine.

Separate physical events from scoring decisions.

Consult current authoritative cricket laws where necessary and distinguish official rules from simplified campus house rules.

Support:
- Legal deliveries.
- Six legal deliveries per over.
- Singles.
- Doubles.
- Triples.
- Boundary fours.
- Boundary sixes.
- Wides.
- No-balls.
- Free hits where applicable.
- Byes.
- Leg byes.
- Bowled.
- Caught.
- LBW.
- Run-out.
- Stumped.
- Hit wicket.
- Strike rotation.
- End-of-over transitions.
- Innings changes.
- Target chasing.
- Match results.
- Ties.
LBW
Evaluate:
- Legality of delivery.
- First relevant contact.
- Bat contact before pad.
- Pitching location.
- Impact location.
- Whether a genuine shot was attempted.
- Projected wicket intersection.
Use the physical state immediately before pad contact to project the unobstructed trajectory.

Do not simply award LBW when the ball touches the pads.

Make LBW optional in casual modes.
Boundaries
Determine whether:
- A ball first lands beyond the boundary.
- A grounded ball subsequently crosses the boundary.
- A fielder contacts the boundary while touching the ball.
- A valid catch occurs before boundary contact.
- Overthrows affect scoring.
Match state machine
MATCH_SETUP
TOSS
INNINGS_SETUP
FIELD_SETUP
DELIVERY_PREPARATION
RUN_UP
BALL_IN_PLAY
SHOT_OR_MISS
FIELDING
RUNNING
DEAD_BALL
ADJUDICATION
SCORE_UPDATE
OVER_COMPLETE
INNINGS_COMPLETE
MATCH_COMPLETE
Handle overlapping running and fielding states concurrently.

Never let a scoring event execute twice.

Keep a chronological event ledger for every delivery.
20. SOLO GAME MODES
A. Free Net Practice
Create a fully configurable training environment.

Allow selection of:
- Ball type.
- Bowling speed.
- Bowling line.
- Bowling length.
- Spin intensity.
- Swing intensity.
- Delivery variation.
- Right-arm or left-arm delivery.
- Random sequences.
- Practice session duration.
The bowling machine should launch actual physical balls.

Support immediate practice reset between deliveries.

Provide optional feedback:
- Bat contact location.
- Shot timing.
- Exit velocity.
- Launch angle.
- Predicted carry distance.
- Bat-face angle.
- Shot direction.
B. Last Over Thriller
Create progressively difficult chase scenarios.
Level	Target
Beginner	6 from 6
Easy	10 from 6
Intermediate	14 from 6
Advanced	18 from 6
Expert	24 from 6
Legendary	30 from 6
Impossible Six	36 from 6
Introduce varied field placements, bowler personalities and delivery strategies.

Create a quick restart function.
C. Survival Mode
The player faces increasingly difficult deliveries.

Progress through:
- Medium pace.
- Fast bowling.
- Swing.
- Seam movement.
- Bouncers.
- Yorkers.
- Spin.
- Mixed variations.
Track:
- Legal deliveries survived.
- Runs scored.
- Longest streak.
- Clean-contact percentage.
- Defensive control.
Prevent indefinite survival through repeatedly leaving harmless deliveries by including scoring objectives or mandatory attacking rounds.
D. Six Hitting Derby
Provide twelve deliveries.

Track:
- Total sixes.
- Total carry distance.
- Longest successful six.
- Highest exit velocity.
- Best timing streak.
Compute distance from the measured trajectory.

Distinguish actual measured landing distance from extrapolated carry distance.

Never fabricate distances.
E. Target Cricket
Generate scoring targets in physically meaningful field regions.

Require the player to deliberately direct shots.

Include:
- Cover challenge.
- Straight-drive challenge.
- Midwicket challenge.
- Point challenge.
- Fine-leg challenge.
- Boundary placement challenge.
Reward controlled placement over indiscriminate power.
21. TWO-PLAYER COMPETITIVE GAME MODES
Implement genuine online multiplayer through short private room codes.

Both players must be able to join from different computers.
A. Super Over
Player A bats while Player B bowls.

AI controls fielders and the non-striker.

After the innings, roles reverse.

Implement:
- Toss.
- Selection of batting or bowling.
- Six legal deliveries.
- Two-wicket innings limit under the selected Super Over rules.
- Extras.
- Target chasing.
- Tiebreaker.
- Rematch.
- Match statistics.
B. Bat vs Ball
Create a configurable head-to-head duel.

Players choose:
- One over.
- Two overs.
- Five overs.
- Ball type.
- Pitch type.
- Boundary size.
- Difficulty assistance.
- Field placement.
The bowler must not see the batsman's hidden intended stroke.

The batsman must not see the bowler's hidden selected delivery unless training assistance explicitly permits it.
C. Six Hitting Duel
Both players receive equivalent seeded delivery sequences.

Alternate turns or play concurrent independent innings.

Compare:
- Total sixes.
- Aggregate carry distance.
- Longest six.
- Stroke consistency.
Use equal physical conditions.
D. Trick Shot Cricket
Players take turns attempting unusual but achievable batting challenges.

Examples:
- Reverse sweep for four.
- Scoop over the wicketkeeper.
- Straight six.
- Cover drive through a narrow gap.
- Pull shot into a designated region.
- Boundary against a yorker.
Record the original delivery parameters, shot category and outcome.

Allow the second player to face an equivalent recreated delivery.

Provide a translucent replay of the original shot before the attempt.
22. SIGNATURE COOPERATIVE MODE — DUO PARTNERSHIP
Two human players begin as batting partners.

One starts on strike.

The other waits at the non-striker's end.

Both players occupy the same synchronised physical world.

The non-striker must remain actively involved.

Implement:
- Independent first-person cameras.
- Running calls.
- Coordinated strike rotation.
- Backup decisions.
- Quick singles.
- Diving saves.
- Run-out risk.
- Real-time communication prompts.
Create cooperative targets.
Challenge	Objective
Freshers	20 from 18 balls
Roommates	36 from 18 balls
Hostel Rivals	48 from 18 balls
Campus Heroes	60 from 24 balls
Last Men Standing	24 from 12 with no wickets to spare
Perfect Partnership	Both players score at least 20 and win
Include individual and shared statistics.

Reward both players' contribution.

Allow instant rematches.
23. GULLY CRICKET — CAMPUS EDITION
Implement a separate casual game configuration using original campus-compatible assets.

Use:
- Tennis balls.
- Taped tennis balls.
- Casual student clothing.
- Portable wickets.
- Smaller playing areas.
- Chalk markings.
- Backpacks and physical boundary markers.
Allow players to customise house rules.
Supported house rules
- One-tip-one-hand.
- One bounce catch.
- Straight six out.
- Hit a designated object and you're out.
- Last man batting.
- Underarm bowling.
- One-over matches.
- Custom scoring zones.
- Double runs in selected regions.
Create a composable rules system.

Reject conflicting configurations or define explicit precedence.

Clearly explain active rules before the first delivery.

Make the atmosphere relaxed, humorous and nostalgic.
24. HOSTEL PREMIER LEAGUE
Create an original college-level cricket tournament.

Use confirmed hostel names from supplied project data.

Where unavailable, use editable fictional placeholders.

Include:
- Hostel selection.
- Original team jerseys.
- Team emblems.
- Tournament brackets.
- League tables.
- Match simulation for unrelated fixtures.
- Semifinals.
- Finals.
- Trophy ceremony.
- Persistent tournament progress.
Allow solo tournaments and private two-player tournament participation.

Keep competition formats short enough for browser play.

Use one- or two-over matches by default.

Make the championship final visually distinct through:
- Night floodlights.
- More spectators.
- Team banners.
- Enhanced broadcast presentation.
- Original trophy.
- Celebratory animations.
25. HIDDEN CAMPUS STORY — THE LAST OVER AT RNT
Create a discoverable nighttime easter egg.

During the in-game night cycle, a mysterious fictional senior occasionally appears in the practice nets.

The player can hear the sound of a cricket ball repeatedly striking the pitch.

No large quest marker should reveal the encounter.

When approached, the character asks:
“You reckon you can survive six balls?”

The player can accept or decline.

Create six progressively challenging deliveries.
1. Outswinger.
2. Inswinger.
3. Off-cutter.
4. Bouncer.
5. Slower delivery.
6. Fast yorker.
Every delivery must be generated using the same physical bowling system.

The player must survive the over and meet a modest scoring requirement.

Completion unlocks:
- Midnight Willow cricket bat.
- Black-and-gold gloves.
- RNT Legend achievement.
- Exclusive nighttime practice challenge.
- A subtle commemorative detail near the practice nets.
Make the encounter atmospheric and grounded in university life.
26. MULTIPLAYER NETWORK ENGINEERING
Implement authoritative multiplayer architecture appropriate for a browser-based cricket simulation.

Reuse existing backend infrastructure where suitable.

Otherwise, create a lightweight WebSocket-based server.

The server owns:
- Ball physics.
- Bat collision adjudication.
- Match state.
- Wickets.
- Scores.
- Player positions.
- Fielding AI.
- Delivery legality.
- Running between wickets.
- Challenge validation.
Clients transmit timestamped input commands.

Use:
- Fixed server simulation ticks.
- Snapshot interpolation.
- Client-side prediction.
- Server reconciliation.
- Input sequencing.
- Clock synchronisation.
- Bounded lag compensation.
- Reconnection handling.
- Room expiry.
- Match recovery.
Cricket-specific latency handling
Cricket batting is extremely time-sensitive.

For example, a delivery travelling at 140 km/h covers approximately 17 metres in 0.44 seconds before accounting for drag and bounce.

A delay of 100 milliseconds can represent several metres of ball travel.

Do not rely solely on naive server-arrival timestamps for bat contact.

Implement bounded historical state evaluation.

Maintain a short authoritative history of:
- Ball states.
- Bat poses.
- Player movement.
- Delivery events.
Validate timestamped stroke inputs against allowable timing windows.

Reconstruct the relevant bat motion and contact at the appropriate simulation time.

Prevent duplicate or inconsistent collision results.

Use clock uncertainty limits and sensible maximum rewind windows.

Keep competitive outcomes fair under ordinary network latency.
Suggested baseline
System	Target
Server gameplay tick	60 Hz
Active ball physics	240 Hz through substeps
Network snapshots	20–30 Hz
Client rendering	Display refresh rate
Test sessions with simulated latency, jitter and packet interruption.

Do not claim real-time multiplayer is deployed unless independent clients can connect to the deployed backend.

If deployment is unavailable, complete and verify the local server implementation.
27. REAL-TIME REPLAY SYSTEM
Implement a circular recorded-state buffer.

Record:
- Ball position.
- Ball orientation.
- Seam orientation.
- Bat transforms.
- Character poses.
- Footwork.
- Delivery parameters.
- Collision events.
- Bounce events.
- Fielding positions.
- Wicket events.
- Boundary events.
Support replay cameras:
- Broadcast camera.
- Behind-the-bowler camera.
- Stump camera.
- Boundary camera.
- Side-on batting camera.
- First-person camera.
- Ball-following cinematic camera.
Trigger optional highlights for:
- Sixes.
- Perfect cover drives.
- Spectacular catches.
- Bowled dismissals.
- Direct-hit run-outs.
- Match-winning boundaries.
- Last-ball finishes.
Include:
- Quarter-speed playback.
- Half-speed playback.
- Normal speed.
- Frame stepping.
- Replay timeline.
- Camera selection.
- Skip replay.
Use recorded states to reproduce the original event accurately.

Do not resimulate uncertain gameplay and present a different result.
28. BALL TRACKING AND ADVANCED ANALYTICS
Create a cricket broadcast-style analysis system.
Delivery tracking
Record:
- Release position.
- Release speed.
- Seam angle.
- Spin rate.
- Initial trajectory.
- Swing displacement.
- Pitching location.
- Bounce height.
- Post-bounce direction.
- Bat contact point.
Batting analysis
Calculate:
- Runs.
- Balls faced.
- Strike rate.
- Boundaries.
- Sixes.
- Dot-ball percentage.
- Average timing error.
- Bat contact quality.
- Exit velocity.
- Launch angle.
- Carry distance.
- Shot-region distribution.
Wagon wheel
Use actual shot trajectories projected onto the ground.

Display shot directions and scoring outcomes.
Pitch map
Display delivery landing locations.

Categorise delivery length based on actual pitching position.
Bat impact heatmap
Create an image of the cricket bat face.

Project actual collision locations into local blade coordinates.

Visualise:
- Sweet-spot strikes.
- Toe-end contacts.
- Leading edges.
- Inside edges.
- Outside edges.
Use this information to provide training recommendations based on stroke history.
Shot comparison
Allow the player to compare their previous two attempts.

Show differences in:
- Timing.
- Bat angle.
- Bat speed.
- Contact location.
- Exit velocity.
- Outcome.
All statistics must originate from actual simulated events.
29. SOUND DESIGN
Create high-quality spatial audio.

Include:
- Leather ball striking willow.
- Tennis-ball bat impact.
- Outside-edge sound.
- Toe-end impact.
- Pitch bounce.
- Wicketkeeper glove collection.
- Stumps being struck.
- Bails falling.
- Bat tapping against clay.
- Running footsteps.
- Sliding bat.
- Fielding throws.
- Appealing.
- Boundary celebrations.
- Crowd reactions.
- Distant campus conversations.
- Evening birds.
- Night insects.
- Wind through trees.
Create distinct bat impact sounds based on contact quality and relative impact velocity.

A perfectly timed straight drive should feel immediately different from a weak outside edge.

Use subtle pitch variation and multiple samples.

Synchronise every impact sound with the corresponding physical event.

Use original or suitably licensed audio.
30. INTERFACE AND VISUAL PRESENTATION
Follow the supplied Stitch references closely.
Main menu
NITA AFTER HOURS
RNT CRICKET
Bas ek aur over.
- Quick Match
- Net Practice
- Solo Challenges
- Play With a Friend
- Super Over
- Hostel Premier League
- Campus Records
- Equipment
- Settings
- Return to Campus
Gameplay HUD
Top left:

HOSTEL XI 84/3

7.2 OVERS

Top right:

TARGET 112

28 FROM 16

Bottom left:

SRIJAN 42 (24)*

Bottom right:

RIGHT ARM FAST

After delivery:

132 km/h

After impact:

PERFECT TIMING

COVER DRIVE · FOUR

Keep the interface compact.

Preserve visibility of the ball, bat and incoming bowler.

Do not place permanent opaque panels over the playing field.
Match summary
Display:
- Match result.
- Batting scorecard.
- Bowling scorecard.
- Fall of wickets.
- Partnerships.
- Extras.
- Wagon wheel.
- Pitch map.
- Longest six.
- Fastest delivery.
- Highlight replays.
All controls must be functional.
31. PERFORMANCE OPTIMISATION
The game must remain suitable for browser deployment.

Target smooth 60 FPS on mainstream student laptops where practical.

Implement:
- Instanced rendering.
- Merged static geometry.
- Shared materials.
- Texture atlases.
- Mesh compression.
- Level of detail.
- Frustum culling.
- Object pooling.
- Efficient shadow maps.
- Lazy loading.
- Adaptive render resolution.
- Reduced distant character animation frequency.
- Spatial indexing.
- Efficient collision broadphase.
- Cached trajectory predictions.
Use detailed physics only for the active cricket ball and immediately relevant interactions.

Reduce AI decision frequency where possible without degrading interception accuracy.

Do not update every distant spectator at full simulation frequency.

Use Web Workers where profiling demonstrates a meaningful benefit.

Provide graphics settings:
Preset	Intended hardware
Low	Integrated graphics
Medium	Ordinary university laptops
High	Dedicated laptop GPUs
Ultra	High-performance gaming hardware
All quality presets must maintain consistent cricket physics.

Measure frame time and memory consumption before and after gameplay.
32. RECOMMENDED SOFTWARE ARCHITECTURE
Adapt the following structure to the existing repository.
cricket/
├── core/
│   ├── CricketGame
│   ├── CricketConfig
│   ├── CricketEvents
│   ├── MatchStateMachine
│   └── DeliveryStateMachine
├── physics/
│   ├── BallDynamics
│   ├── Aerodynamics
│   ├── SwingModel
│   ├── SpinModel
│   ├── PitchCollision
│   ├── BatCollision
│   ├── ContinuousCollision
│   ├── WicketPhysics
│   ├── GrassDynamics
│   └── TrajectoryPredictor
├── batting/
│   ├── BattingController
│   ├── BattingRig
│   ├── StrokeLibrary
│   ├── ShotSelection
│   ├── Footwork
│   ├── SwingGenerator
│   └── ContactAnalysis
├── bowling/
│   ├── BowlingController
│   ├── DeliveryLibrary
│   ├── BowlingRig
│   ├── TargetSolver
│   └── ReleaseController
├── fielding/
│   ├── FieldManager
│   ├── FielderController
│   ├── InterceptionPlanner
│   ├── CatchSystem
│   ├── ThrowSystem
│   └── WicketKeeper
├── ai/
│   ├── BowlerAI
│   ├── BatsmanAI
│   ├── FieldingAI
│   ├── PartnerAI
│   ├── TacticalPlanner
│   └── PlayerModel
├── rules/
│   ├── CricketRules
│   ├── ScoringEngine
│   ├── DismissalEngine
│   ├── LBWResolver
│   ├── BoundaryResolver
│   ├── RunningResolver
│   └── GullyRules
├── modes/
│   ├── NetPractice
│   ├── QuickMatch
│   ├── SuperOver
│   ├── LastOverThriller
│   ├── SixHittingDerby
│   ├── TargetCricket
│   ├── Survival
│   ├── DuoPartnership
│   ├── HostelLeague
│   └── MidnightChallenge
├── multiplayer/
│   ├── RoomManager
│   ├── AuthoritativeMatch
│   ├── StateHistory
│   ├── InputPrediction
│   ├── Synchronisation
│   └── Reconciliation
├── rendering/
│   ├── GroundEnvironment
│   ├── CricketEquipment
│   ├── CharacterRig
│   ├── AnimationController
│   └── GroundLighting
├── analytics/
│   ├── DeliveryRecorder
│   ├── WagonWheel
│   ├── PitchMap
│   ├── BatHeatmap
│   └── ReplaySystem
├── audio/
├── ui/
└── tests/
Avoid monolithic files and unnecessary abstraction.

Keep physics and rules independently testable without rendering.

Share deterministic simulation logic between client and server where practical.
33. AUTOMATED PHYSICS AND GAMEPLAY TESTING
Build a dedicated test suite.
Ball physics
- Gravity-only flight.
- Drag-induced deceleration.
- Inswing.
- Outswing.
- Seam stability.
- Topspin.
- Backspin.
- Sidespin.
- Spin decay.
- Pitch restitution.
- Grass rolling resistance.
- High-speed collision detection.
Bat collisions
- Straight drive.
- Defensive block.
- Clean sweet-spot impact.
- Early contact.
- Late contact.
- Outside edge.
- Inside edge.
- Top edge.
- Toe-end contact.
- Complete miss.
- High-speed yorker.
- Sweeping rotating bat collision.
Bowling
- Valid delivery targeting.
- Yorker targeting.
- Good-length targeting.
- Bouncer.
- Spin variation.
- Slower delivery.
- Release timing errors.
- Wide delivery.
- No-ball detection.
Cricket rules
- Four.
- Six.
- Wide.
- No-ball.
- Free hit.
- Bowled.
- LBW.
- Caught.
- Stumped.
- Run-out.
- Bye.
- Leg bye.
- Strike rotation.
- End of over.
- Successful chase.
- Tied match.
- Super Over progression.
Multiplayer
- Independent clients.
- Joining and leaving rooms.
- Alternating batting and bowling.
- Simultaneous running.
- Latency compensation.
- Score synchronisation.
- Disconnect recovery.
- Duplicate event prevention.
- Match completion.
Numerical stability
Verify:
- No NaN values.
- No infinite velocities.
- No spontaneous energy explosions.
- No ball tunnelling.
- No repeated contact loops.
- No persistent stuck states.
- No duplicated scoring.
- No negative match progression.
Run equivalent scenarios at 30, 60, 120 and 144 rendering FPS.

Report measured differences.
34. AUTOMATED SIMULATION AND BALANCING
Create headless AI-versus-AI simulation capability.

Run large batches of deliveries and short matches.

For each pitch preset and difficulty level, measure:
- Average runs per ball.
- Dot-ball percentage.
- Boundary frequency.
- Dismissal frequency.
- Edge frequency.
- Swing displacement.
- Spin deviation.
- Average bounce height.
- Shot exit velocity.
- Average carry distance.
- Fielding success rate.
- Match completion rate.
- Invalid game-state frequency.
- Physics execution time.
Use reproducible random seeds.

Investigate unrealistic distributions.

Correct the physical or gameplay causes.

Do not manipulate the scoring engine to force realistic-looking statistics.

Maintain separate physics calibration and difficulty configuration.

Do not claim that a particular number of simulations ran unless verified.
35. IMPLEMENTATION PHASES
Proceed in the following order.
Phase 1 — Cricket physics sandbox
Implement:
- Pitch.
- Wickets.
- Cricket ball.
- Fixed-timestep physics.
- Bowling machine.
- Bat collision.
- First-person camera.
- Basic batting stroke.
- Visible shot feedback.
At the end of this phase, I must be able to face a delivery, swing, miss, defend or hit the ball through actual physical contact.
Phase 2 — Complete batting
Implement:
- Articulated arms.
- Detailed equipment.
- Footwork.
- Stroke library.
- Shot selection.
- Timing.
- Ball tracking.
- Training feedback.
- Net practice.
Phase 3 — Bowling and pitch physics
Implement:
- Bowling controls.
- Swing.
- Seam.
- Spin.
- Pitch presets.
- Bowling animations.
- AI bowler.
Phase 4 — Functional match
Implement:
- AI batsman.
- Fielders.
- Wicketkeeper.
- Running.
- Dismissals.
- Scoring.
- Innings.
- Complete solo Super Over.
Phase 5 — Solo challenges
Implement:
- Last Over Thriller.
- Six Hitting Derby.
- Target Cricket.
- Survival.
- Gully Cricket.
- Training analytics.
Phase 6 — Multiplayer
Implement:
- Authoritative server.
- Private rooms.
- Two-client synchronisation.
- Multiplayer Super Over.
- Bat vs Ball.
- Network latency handling.
Phase 7 — Cooperative gameplay
Implement:
- Duo Partnership.
- Coordinated running.
- Run-out adjudication.
- Trick shot challenges.
- Multiplayer rematches.
Phase 8 — Environmental polish
Implement:
- Accurate RNT Ground.
- Detailed campus scenery.
- Lighting presets.
- Spectators.
- Audio.
- Seasonal environment.
- Advanced animations.
- Stitch-based interface reproduction.
Phase 9 — Progression
Implement:
- Hostel Premier League.
- Personal records.
- Campus leaderboards.
- Achievements.
- Equipment unlockables.
- Midnight RNT Challenge.
Phase 10 — Final quality assurance
Complete:
- Automated tests.
- Browser-based gameplay testing.
- Performance profiling.
- Multiplayer verification.
- Physics calibration.
- Visual comparison with references.
- Regression testing.
- Memory cleanup.
- Documentation.
Maintain the working implementation throughout development.

Do not abandon an incomplete phase to create decorative interfaces for future phases.
36. ABSOLUTE NON-NEGOTIABLE REQUIREMENTS
Never implement:
- Predetermined ball trajectories after bat contact.
- Guaranteed successful shots.
- Random dismissals unrelated to physical events.
- Artificial sixes triggered by perfect timing alone.
- Invisible oversized bat collision boxes.
- Teleporting balls.
- Teleporting fielders.
- Automatic catches irrespective of reach.
- Fake bowling variations.
- Fake swing animations.
- Fake multiplayer.
- Fake online players.
- Fake leaderboards.
- Fabricated statistics.
- Floating bats disconnected from hands.
- Untextured primitive sporting equipment.
- Placeholder menus presented as completed features.
- External game embeds.
- Unnecessary full-page reloads.
Do not replace difficult mechanics with scripted animations and describe them as implemented physics.

Do not declare the game complete solely because it renders.
37. FINAL ACCEPTANCE TEST
Before considering the project complete, verify the following experience.

A student enters RNT Ground from the campus.

They pick up a detailed cricket bat and enter first-person batting mode.

They face a fast bowler.

The ball swings naturally through the air, pitches, changes direction and approaches the bat.

The student attempts a cover drive.

A correctly executed shot travels through a gap in the field.

A mistimed attempt produces an edge.

A missed delivery can physically disturb the stumps.

A fielder can intercept the ball, collect it and throw it towards the wicket.

The student can call for a run, dive into the crease and survive a close run-out.

They can switch to bowling and attempt a yorker.

They can invite a friend to a private Super Over.

They can play cooperative cricket together.

They can complete a last-ball chase, watch the winning replay, inspect their actual performance statistics and return to the campus seamlessly.

That is the required standard.
38. EXECUTION INSTRUCTION
Begin implementation immediately.

Do not respond with another proposal, high-level architecture diagram or hypothetical implementation.

Inspect the repository, establish the integration plan internally, create the implementation tracking document and start writing working code.

Use available terminal, browser, modelling, asset-generation and testing tools.

Launch the project locally.

Inspect the rendered experience.

Playtest the mechanics.

Capture screenshots at meaningful milestones.

Compare visual results against the supplied references.

Fix defects.

Continue through the implementation phases wherever the execution environment permits.

At completion, provide:
- Working launch instructions.
- Implemented features.
- Actual screenshots.
- Test results.
- Physics calibration assumptions.
- Multiplayer verification results.
- Performance measurements.
- Known limitations.
- Outstanding deployment dependencies.
- Files created and modified.
Do not conceal incomplete functionality.

Build a cricket game good enough that NIT Agartala students spend their vacations playing cricket together at a virtual recreation of their own university ground.
How I would execute this with Opus
I would keep the entire prompt in CRICKET_MASTER_SPEC.md inside your repository and give Opus this additional starting instruction.
Read CRICKET_MASTER_SPEC.md completely before editing.

Treat it as the permanent engineering specification for the cricket
module. Inspect all supplied Stitch references and existing campus
assets.

Start implementing immediately.

Your first major milestone is a genuinely playable first-person
batting simulator with beautiful equipment, a physically simulated
cricket ball, a detailed pitch, believable bowling deliveries and
actual moving bat-ball collision.

Do not spend the first development session building menus,
leaderboards, achievements or tournament interfaces.

Establish a playable foundation. Test it in the browser, inspect
screenshots, debug it, then continue through the remaining phases.

Maintain CRICKET_IMPLEMENTATION.md so development can continue
across context windows without losing technical decisions.

Use subagents for independent engineering tasks where supported.

Do not simplify the gameplay specification merely because the
project is ambitious.

Do not stop at planning. Build, run, test and improve.
What you should prioritise
Honestly, a full implementation of this specification is approaching the scope of a standalone indie cricket game. I wouldn't expect even Opus to execute everything competently in a single uninterrupted generation.

These are the mechanics I'd judge its first implementation on.
Mechanic	Importance
Actual rotating bat–ball collision	10/10
First-person batting animations	10/10
Satisfying willow impact sound	10/10
Ball visibility and timing	10/10
Realistic swing, seam and spin	10/10
Multiplayer Super Over	10/10
Intelligent fielding	9/10
Last Over Thriller	9/10
Duo Partnership	9/10
Cinematic replays	8/10
Hostel Premier League	7/10
My strongest recommendation is to perfect the experience of facing just six deliveries first. If facing a 135 km/h inswinger, narrowly surviving a yorker and smashing the final delivery over long-on feels genuinely satisfying, you've already built something students will want to play repeatedly. Everything else builds on that foundation.

i am attatching the asset sheet keep everything 1:1 except the map, the map should be based on real map and reflect the real map, u can add modificcations like decorations removal and addition of things tho(that obviously doesnt change the map ofc)

if u think some stuff are too much and beyond the scope of a web based game that might be played by 200-300+ people and the entire thing will be hosted from this pc as a server u can cut stuff down with asking qstns and permissions