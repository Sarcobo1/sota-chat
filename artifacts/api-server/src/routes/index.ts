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


export default router;
