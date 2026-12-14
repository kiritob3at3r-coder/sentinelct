"""Parse Twitter's nested GraphQL JSON into clean objects."""
from datetime import datetime


def parse_user(user_result: dict) -> dict | None:
    """Parse a user result from GraphQL into a clean user object."""
    if not user_result or user_result.get("__typename") == "UserUnavailable":
        return None

    legacy = user_result.get("legacy", {})
    rest_id = user_result.get("rest_id", "")

    # Twitter moved screen_name/name/created_at into user_result.core
    user_core = user_result.get("core", {})
    screen_name = user_core.get("screen_name") or legacy.get("screen_name", "")
    name = user_core.get("name") or legacy.get("name", "")
    created_at = user_core.get("created_at") or legacy.get("created_at", "")

    return {
        "userId": rest_id,
        "username": screen_name,
        "name": name,
        "description": legacy.get("description", ""),
        "location": legacy.get("location", ""),
        "url": legacy.get("url", ""),
        "profileImageUrl": (legacy.get("profile_image_url_https", "") or "").replace("_normal", "_400x400"),
        "profileBannerUrl": legacy.get("profile_banner_url", ""),
        "isVerified": legacy.get("verified", False),
        "isBlueVerified": user_result.get("is_blue_verified", False),
        "verifiedType": user_result.get("verified_type", ""),
        "followers": legacy.get("followers_count", 0),
        "following": legacy.get("friends_count", 0),
        "tweets": legacy.get("statuses_count", 0),
        "likes": legacy.get("favourites_count", 0),
        "listed": legacy.get("listed_count", 0),
        "media": legacy.get("media_count", 0),
        "joinedAt": _parse_twitter_date(created_at),
        "isProtected": legacy.get("protected", False),
        "pinnedTweetId": (legacy.get("pinned_tweet_ids_str") or [None])[0],
    }


def parse_tweet(tweet_result: dict) -> dict | None:
    """Parse a tweet result from GraphQL into a clean tweet object."""
    if not tweet_result:
        return None

    typename = tweet_result.get("__typename", "")
    if typename == "TweetWithVisibilityResults":
        tweet_result = tweet_result.get("tweet", tweet_result)
    elif typename == "TweetTombstone":
        return None

    legacy = tweet_result.get("legacy", {})
    if not legacy:
        return None

    core = tweet_result.get("core", {})
    user_result = core.get("user_results", {}).get("result", {})
    user_legacy = user_result.get("legacy", {})
    # Twitter moved screen_name/name into user_result.core
    user_core = user_result.get("core", {})

    tweet_id = legacy.get("id_str", tweet_result.get("rest_id", ""))
    # Prefer note_tweet for long-form tweets (>280 chars), fall back to legacy
    note_tweet = tweet_result.get("note_tweet", {}).get("note_tweet_results", {}).get("result", {})
    full_text = note_tweet.get("text") or legacy.get("full_text", "")

    # Determine tweet type
    tweet_type = "tweet"
    retweeted_tweet_id = None
    quoted_tweet_id = None

    retweeted = legacy.get("retweeted_status_result", {}).get("result")
    retweeted_username = None
    if retweeted:
        tweet_type = "retweet"
        # Unwrap TweetWithVisibilityResults if present
        if retweeted.get("__typename") == "TweetWithVisibilityResults":
            retweeted = retweeted.get("tweet", retweeted)
        rt_legacy = retweeted.get("legacy", {})
        retweeted_tweet_id = rt_legacy.get("id_str", retweeted.get("rest_id", ""))
        rt_user = retweeted.get("core", {}).get("user_results", {}).get("result", {})
        retweeted_username = (
            rt_user.get("core", {}).get("screen_name")
            or rt_user.get("legacy", {}).get("screen_name", "")
        )

    quoted = tweet_result.get("quoted_status_result", {}).get("result")
    quoted_username = None
    quoted_content = None
    if quoted and not retweeted:
        tweet_type = "quote"
        # Unwrap TweetWithVisibilityResults if present
        if quoted.get("__typename") == "TweetWithVisibilityResults":
            quoted = quoted.get("tweet", quoted)
        qt_legacy = quoted.get("legacy", {})
        quoted_tweet_id = qt_legacy.get("id_str", quoted.get("rest_id", ""))
        qt_user = quoted.get("core", {}).get("user_results", {}).get("result", {})
        quoted_username = (
            qt_user.get("core", {}).get("screen_name")
            or qt_user.get("legacy", {}).get("screen_name", "")
        )
        qt_note = quoted.get("note_tweet", {}).get("note_tweet_results", {}).get("result", {})
        quoted_content = qt_note.get("text") or qt_legacy.get("full_text", "")

    if legacy.get("in_reply_to_status_id_str"):
        tweet_type = "reply"

    # For retweets, use the original tweet's content/media/urls instead of
    # the truncated "RT @user: ..." wrapper. Everything else (author,
    # engagement, timestamps) stays from the retweet itself.
    content_legacy = rt_legacy if retweeted and rt_legacy else legacy
    if retweeted and rt_legacy:
        # Check note_tweet on the retweeted object for long-form text
        rt_note = retweeted.get("note_tweet", {}).get("note_tweet_results", {}).get("result", {})
        full_text = rt_note.get("text") or rt_legacy.get("full_text", full_text)
    else:
        full_text = content_legacy.get("full_text", full_text)

    # Parse media
    media = []
    extended_entities = content_legacy.get("extended_entities", {})
    for m in extended_entities.get("media", []):
        media_type = m.get("type", "photo")
        media_url = m.get("media_url_https", "")
        if media_type == "video" or media_type == "animated_gif":
            variants = m.get("video_info", {}).get("variants", [])
            mp4s = [v for v in variants if v.get("content_type") == "video/mp4"]
            if mp4s:
                best = max(mp4s, key=lambda v: v.get("bitrate", 0))
                media_url = best.get("url", media_url)
            media_type = "video" if media_type == "video" else "gif"
        media.append({
            "type": media_type,
            "url": media_url,
            "thumbnailUrl": m.get("media_url_https", ""),
        })

    # Parse URLs
    urls = []
    for u in content_legacy.get("entities", {}).get("urls", []):
        urls.append({
            "url": u.get("url", ""),
            "expandedUrl": u.get("expanded_url", ""),
            "displayUrl": u.get("display_url", ""),
        })

    # Parse hashtags and mentions
    hashtags = [h.get("text", "") for h in content_legacy.get("entities", {}).get("hashtags", [])]
    mentions = [m.get("screen_name", "") for m in content_legacy.get("entities", {}).get("user_mentions", [])]

    return {
        "tweetId": tweet_id,
        "authorId": user_result.get("rest_id", ""),
        "authorUsername": user_core.get("screen_name") or user_legacy.get("screen_name", ""),
        "type": tweet_type,
        "content": full_text,
        "media": media,
        "urls": urls,
        "hashtags": hashtags,
        "mentions": mentions,
        "engagement": {
            "likes": legacy.get("favorite_count", 0),
            "retweets": legacy.get("retweet_count", 0),
            "replies": legacy.get("reply_count", 0),
            "quotes": legacy.get("quote_count", 0),
            "views": _parse_views(tweet_result),
            "bookmarks": legacy.get("bookmark_count", 0),
        },
        "inReplyToTweetId": legacy.get("in_reply_to_status_id_str"),
        "inReplyToUserId": legacy.get("in_reply_to_user_id_str"),
        "inReplyToUsername": legacy.get("in_reply_to_screen_name"),
        "conversationId": legacy.get("conversation_id_str", ""),
        "quotedTweetId": quoted_tweet_id,
        "quotedUsername": quoted_username,
        "quotedContent": quoted_content,
        "retweetedTweetId": retweeted_tweet_id,
        "retweetedUsername": retweeted_username,
        "lang": legacy.get("lang", ""),
        "source": _extract_source(legacy.get("source", "")),
        "tweetCreatedAt": _parse_twitter_date(legacy.get("created_at", "")),
    }


def parse_timeline_entries(data: dict, entry_path: str = "data.list.tweets_timeline.timeline") -> tuple[list[dict], str | None]:
    """Parse timeline entries from a GraphQL response.

    Returns (tweets, next_cursor).
    """
    # Navigate nested path
    obj = data
    for key in entry_path.split("."):
        obj = obj.get(key, {})

    instructions = obj.get("instructions", [])
    tweets = []
    next_cursor = None

    for instr in instructions:
        instr_type = instr.get("type", "")
        entries = []

        if instr_type == "TimelineAddEntries":
            entries = instr.get("entries", [])
        elif instr_type == "TimelineReplaceEntry":
            entries = [instr.get("entry", {})]

        for entry in entries:
            content = entry.get("content", {})
            entry_type = content.get("entryType", content.get("__typename", ""))

            if entry_type == "TimelineTimelineItem":
                tweet_result = content.get("itemContent", {}).get("tweet_results", {}).get("result")
                if tweet_result:
                    parsed = parse_tweet(tweet_result)
                    if parsed:
                        tweets.append(parsed)

            elif entry_type == "TimelineTimelineModule":
                for item in content.get("items", []):
                    item_content = item.get("item", {}).get("itemContent", {})
                    tweet_result = item_content.get("tweet_results", {}).get("result")
                    if tweet_result:
                        parsed = parse_tweet(tweet_result)
                        if parsed:
                            tweets.append(parsed)

            elif entry_type == "TimelineTimelineCursor":
                if content.get("cursorType") == "Bottom":
                    next_cursor = content.get("value")
            # Also check entry-level cursor
            entry_id = entry.get("entryId", "")
            if "cursor-bottom" in entry_id:
                cursor_val = content.get("value")
                if not cursor_val:
                    cursor_val = content.get("itemContent", {}).get("value")
                if cursor_val:
                    next_cursor = cursor_val

    return tweets, next_cursor


def parse_user_timeline(data: dict) -> tuple[list[dict], str | None]:
    """Parse user tweets timeline response."""
    # Twitter moved from timeline_v2 to timeline
    tweets, cursor = parse_timeline_entries(data, "data.user.result.timeline.timeline")
    if not tweets:
        # Fallback to legacy path
        tweets, cursor = parse_timeline_entries(data, "data.user.result.timeline_v2.timeline")
    return tweets, cursor


def parse_search_timeline(data: dict) -> tuple[list[dict], str | None]:
    """Parse search results response."""
    return parse_timeline_entries(data, "data.search_by_raw_query.search_timeline.timeline")


def parse_list_timeline(data: dict) -> tuple[list[dict], str | None]:
    """Parse list timeline response."""
    return parse_timeline_entries(data, "data.list.tweets_timeline.timeline")


def parse_followers(data: dict) -> tuple[list[dict], str | None]:
    """Parse followers/following list response."""
    timeline = data.get("data", {}).get("user", {}).get("result", {}).get("timeline", {}).get("timeline", {})
    instructions = timeline.get("instructions", [])
    users = []
    next_cursor = None

    for instr in instructions:
        if instr.get("type") == "TimelineAddEntries":
            for entry in instr.get("entries", []):
                content = entry.get("content", {})
                if content.get("entryType") == "TimelineTimelineItem":
                    user_result = content.get("itemContent", {}).get("user_results", {}).get("result")
                    if user_result:
                        parsed = parse_user(user_result)
                        if parsed:
                            users.append(parsed)
                entry_id = entry.get("entryId", "")
                if "cursor-bottom" in entry_id:
                    cursor_val = content.get("value")
                    if cursor_val:
                        next_cursor = cursor_val

    return users, next_cursor


def parse_tweet_engagers(data: dict, timeline_key: str) -> tuple[list[dict], str | None]:
    """Parse retweeters/favoriters response (data.{timeline_key}.timeline)."""
    timeline = data.get("data", {}).get(timeline_key, {}).get("timeline", {})
    instructions = timeline.get("instructions", [])
    users = []
    next_cursor = None

    for instr in instructions:
        if instr.get("type") == "TimelineAddEntries":
            for entry in instr.get("entries", []):
                content = entry.get("content", {})
                if content.get("entryType") == "TimelineTimelineItem":
                    user_result = content.get("itemContent", {}).get("user_results", {}).get("result")
                    if user_result:
                        parsed = parse_user(user_result)
                        if parsed:
                            users.append(parsed)
                entry_id = entry.get("entryId", "")
                if "cursor-bottom" in entry_id:
                    cursor_val = content.get("value")
                    if cursor_val:
                        next_cursor = cursor_val

    return users, next_cursor


def parse_tweet_detail(data: dict) -> dict | None:
    """Parse a single tweet detail response."""
    result = data.get("data", {}).get("tweetResult", {}).get("result")
    if result:
        return parse_tweet(result)
    return None


def parse_user_by_screen_name(data: dict) -> dict | None:
    """Parse UserByScreenName response."""
    result = data.get("data", {}).get("user", {}).get("result")
    if result:
        return parse_user(result)
    return None


def parse_search_users(data: dict) -> tuple[list[dict], str | None]:
    """Parse search results with product=People (user results, not tweets)."""
    timeline = (
        data.get("data", {})
        .get("search_by_raw_query", {})
        .get("search_timeline", {})
        .get("timeline", {})
    )
    instructions = timeline.get("instructions", [])
    users = []
    next_cursor = None

    for instr in instructions:
        if instr.get("type") == "TimelineAddEntries":
            for entry in instr.get("entries", []):
                content = entry.get("content", {})
                entry_type = content.get("entryType", content.get("__typename", ""))

                if entry_type == "TimelineTimelineItem":
                    user_result = content.get("itemContent", {}).get("user_results", {}).get("result")
                    if user_result:
                        parsed = parse_user(user_result)
                        if parsed:
                            users.append(parsed)

                entry_id = entry.get("entryId", "")
                if "cursor-bottom" in entry_id:
                    cursor_val = content.get("value")
                    if not cursor_val:
                        cursor_val = content.get("itemContent", {}).get("value")
                    if cursor_val:
                        next_cursor = cursor_val

    return users, next_cursor


def parse_users_by_rest_ids(data: dict) -> list[dict]:
    """Parse UsersByRestIds response."""
    results = data.get("data", {}).get("users", [])
    users = []
    for item in results:
        user_result = item.get("result", {})
        if user_result:
            parsed = parse_user(user_result)
            if parsed:
                users.append(parsed)
    return users


def parse_list_details(data: dict) -> dict | None:
    """Parse list metadata from a list timeline response.

    The ListLatestTweetsTimeline response includes list info at data.list.
    """
    list_data = data.get("data", {}).get("list", {})
    if not list_data:
        return None

    # Extract creator info
    creator = None
    user_results = list_data.get("user_results", {}).get("result", {})
    if user_results:
        creator = parse_user(user_results)

    # Banner image — try custom first, then default
    banner_url = ""
    for banner_key in ("custom_banner_media", "default_banner_media"):
        banner = list_data.get(banner_key, {})
        if banner:
            media_info = banner.get("media_info", {})
            url = media_info.get("original_img_url", "")
            if url:
                banner_url = url
                break

    # created_at can be a timestamp (ms) or a date string
    created_at = list_data.get("created_at", "")
    if isinstance(created_at, (int, float)):
        from datetime import datetime, timezone
        created_at = datetime.fromtimestamp(created_at / 1000, tz=timezone.utc).isoformat()
    elif isinstance(created_at, str):
        created_at = _parse_twitter_date(created_at) or created_at

    return {
        "listId": list_data.get("id_str", ""),
        "name": list_data.get("name", ""),
        "description": list_data.get("description", ""),
        "memberCount": list_data.get("member_count", 0),
        "subscriberCount": list_data.get("subscriber_count", 0),
        "creator": creator,
        "createdAt": created_at,
        "bannerUrl": banner_url,
        "isPrivate": list_data.get("mode", "") == "Private",
    }


def parse_list_members(data: dict) -> tuple[list[dict], str | None]:
    """Parse list members response."""
    timeline = data.get("data", {}).get("list", {}).get("members_timeline", {}).get("timeline", {})
    instructions = timeline.get("instructions", [])
    users = []
    next_cursor = None

    for instr in instructions:
        if instr.get("type") == "TimelineAddEntries":
            for entry in instr.get("entries", []):
                content = entry.get("content", {})
                if content.get("entryType") == "TimelineTimelineItem":
                    user_result = content.get("itemContent", {}).get("user_results", {}).get("result")
                    if user_result:
                        parsed = parse_user(user_result)
                        if parsed:
                            users.append(parsed)
                entry_id = entry.get("entryId", "")
                if "cursor-bottom" in entry_id:
                    cursor_val = content.get("value")
                    if cursor_val:
                        next_cursor = cursor_val

    return users, next_cursor


def _parse_twitter_date(date_str: str) -> str | None:
    """Parse Twitter's date format into ISO format."""
    if not date_str:
        return None
    try:
        dt = datetime.strptime(date_str, "%a %b %d %H:%M:%S %z %Y")
        return dt.isoformat()
    except (ValueError, TypeError):
        return date_str


def _parse_views(tweet_result: dict) -> int:
    """Extract view count from tweet result."""
    views = tweet_result.get("views", {})
    count = views.get("count")
    if count:
        try:
            return int(count)
        except (ValueError, TypeError):
            pass
    return 0


def _extract_source(source_html: str) -> str:
    """Extract source app name from HTML string."""
    if not source_html:
        return ""
    if ">" in source_html and "<" in source_html:
        try:
            return source_html.split(">")[1].split("<")[0]
        except IndexError:
            pass
    return source_html
