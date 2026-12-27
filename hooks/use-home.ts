"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchClientFeedback, fetchHomePosts, fetchHomeProjects, fetchPostContent, fetchReviewSentAt } from "@/lib/page-data";

// What Home is worked out from (lib/home.ts): the posts and projects the
// person can see (RLS), and when those with their client were sent. Read
// on the server with the page on a fresh load (lib/page-seed.ts).
export const homePostsQuery = () =>
  queryOptions({ queryKey: ["home-posts"], queryFn: () => fetchHomePosts(createClient()) });

export const reviewSentAtQuery = () =>
  queryOptions({ queryKey: ["review-sent-at"], queryFn: () => fetchReviewSentAt(createClient()) });

export const postContentQuery = () =>
  queryOptions({ queryKey: ["home-post-content"], queryFn: () => fetchPostContent(createClient()) });

export const clientFeedbackQuery = () =>
  queryOptions({ queryKey: ["home-client-feedback"], queryFn: () => fetchClientFeedback(createClient()) });

export const homeProjectsQuery = () =>
  queryOptions({ queryKey: ["home-projects"], queryFn: () => fetchHomeProjects(createClient()) });

// Asked again on arriving, unless it only just came with the page: a post
// moved on elsewhere is off the list.
const JUST_READ_MS = 3000;
const onArriving = (q: { state: { dataUpdatedAt: number } }) => (Date.now() - q.state.dataUpdatedAt > JUST_READ_MS ? "always" : false);

export const useHomePosts = () => useQuery({ ...homePostsQuery(), refetchOnMount: onArriving });
export const useReviewSentAt = () => useQuery({ ...reviewSentAtQuery(), refetchOnMount: onArriving });
export const usePostContent = () => useQuery({ ...postContentQuery(), refetchOnMount: onArriving });
export const useClientFeedback = () => useQuery({ ...clientFeedbackQuery(), refetchOnMount: onArriving });
export const useHomeProjects = () => useQuery(homeProjectsQuery());
