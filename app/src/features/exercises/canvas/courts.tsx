import { getExerciseCourt, type ExerciseCourtId } from "../exerciseCourts";
import { type ExerciseShotStyle } from "../exerciseTypes";
import { FigureOutfit } from "./PlayerFigure";
import { BASKETBALL, BASKETBALL_SCENE_METERS, Basketball, BasketballCourt } from "./basketball";
import { FootballSurface, SoccerBall } from "./football";
import { BallHeights, LobArc, ShotArc } from "./paths";
import { BallComponent, CourtSurfaceProps } from "./primitives";

// Each court draws its own surface and ball; the markers, routes and annotations on top are shared.
export const COURT_RENDERERS: Record<
  ExerciseCourtId,
  {
    Surface: React.ComponentType<CourtSurfaceProps>;
    Ball: BallComponent;
    shotArcs: Record<ExerciseShotStyle, ShotArc> | null;
    figureHeight: number;
    outfit: FigureOutfit;
    ballHeights: BallHeights | null;
    ballRadius: number | null;
    lob: LobArc;
  }
> = {
  // Figures are stylised on the football pitch, where true scale would make them tiny; on the basketball court they stand about 1.85 m tall.
  football: {
    Surface: FootballSurface,
    Ball: SoccerBall,
    shotArcs: null,
    figureHeight: 0.75,
    outfit: "football",
    ballHeights: null,
    ballRadius: null,
    // A lofted ball leaves and lands on the grass and rises with the length of the pass.
    lob: { release: 0.075, catch: 0.075, minLift: 0.5, liftPerUnit: 0.22 },
  },
  // A jump shot is released at about 2.4 m into a rim at 3.05 m, rising at least half a metre above the rim.
  basketball: {
    Surface: BasketballCourt,
    Ball: Basketball,
    shotArcs: {
      jump: {
        release: 2.4 / BASKETBALL_SCENE_METERS,
        rim: BASKETBALL.rim / BASKETBALL_SCENE_METERS,
        clearance: 0.5 / BASKETBALL_SCENE_METERS,
      },
      // A lay-up is laid up softly from just under the rim; a dunk is pushed down through it from above.
      layup: {
        release: 2.9 / BASKETBALL_SCENE_METERS,
        rim: BASKETBALL.rim / BASKETBALL_SCENE_METERS,
        clearance: 0.2 / BASKETBALL_SCENE_METERS,
      },
      // The dunk leaves the hands just above the rim, where the dunker's raised hands are at the top of the jump.
      dunk: { release: 3.15 / BASKETBALL_SCENE_METERS, rim: BASKETBALL.rim / BASKETBALL_SCENE_METERS, clearance: -1 },
    },
    figureHeight: 1.85 / BASKETBALL_SCENE_METERS / getExerciseCourt("basketball").markerScale,
    outfit: "basketball",
    // Passes travel at chest height; a dribble is drawn by the dribbler, bouncing in time with the hand.
    ballHeights: { pass: 1.2 / BASKETBALL_SCENE_METERS },
    // The ball is sized to the figure rather than in centimetres: about as wide as its head and some 40 % of its
    // shoulders, as on a real player. The figures' heads are a little large, so a true 24 cm ball looks too small.
    ballRadius: 0.165 / BASKETBALL_SCENE_METERS,
    // A lob is thrown from above the head and caught high, peaking well over a defender's reach.
    lob: {
      release: 2.2 / BASKETBALL_SCENE_METERS,
      catch: 2.3 / BASKETBALL_SCENE_METERS,
      minLift: 1.1 / BASKETBALL_SCENE_METERS,
      liftPerUnit: 0.22,
    },
  },
};
