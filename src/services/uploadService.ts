import type { AttemptScreenshots } from "../types";
import { httpGet } from "./apiClient";

export const fetchAttemptScreenshots = (
  attemptId: number,
  page = 1,
  pageSize = 20
) =>
  httpGet<AttemptScreenshots>(
    `/api/Upload/attempt/${attemptId}/screenshots`,
    {
      params: {
        pageNumber: page,
        pageSize,
      },
    }
  );

export const fetchLatestScreenshot = (attemptId: number) =>
  httpGet<AttemptScreenshots["screenshots"][number]>(
    `/api/Upload/attempt/${attemptId}/screenshots/latest`
  );

