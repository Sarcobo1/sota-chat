import { Router, type IRouter } from "express";
import healthRouter from "./health";
import feedRouter from "./feed";
import usersRouter from "./users";
import postsRouter from "./posts";
import storiesRouter from "./stories";
import modelsRouter from "./models";
import arenaRouter from "./arena";
import battlesRouter from "./battles";
import challengesRouter from "./challenges";
import leaderboardRouter from "./leaderboard";
import papersRouter from "./papers";
import notificationsRouter from "./notifications";
import roomsRouter from "./rooms";
import meRouter from "./me";
import storageRouter from "./storage";
import newsRouter from "./news";
import qaRouter from "./qa";
import commentsRouter from "./comments";
import reputationRouter from "./reputation";
import discoveriesRouter from "./discoveries";
import modelMemoryRouter from "./model-memory";
import labsRouter from "./labs";


const router: IRouter = Router();

router.use(healthRouter);
router.use(meRouter);
router.use("/auth", meRouter);
router.use(feedRouter);
router.use(usersRouter);
router.use(postsRouter);
router.use(storiesRouter);
router.use(modelsRouter);
router.use(arenaRouter);
router.use(battlesRouter);
router.use(challengesRouter);
router.use(leaderboardRouter);
router.use(papersRouter);
router.use(notificationsRouter);
router.use(roomsRouter);
router.use(storageRouter);
router.use(newsRouter);
router.use(qaRouter);
router.use(commentsRouter);
router.use(reputationRouter);
router.use(discoveriesRouter);
router.use(modelMemoryRouter);
router.use(labsRouter);


export default router;
