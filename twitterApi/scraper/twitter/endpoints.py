"""GraphQL endpoint definitions — maps API operations to variables/features."""
from twitter.query_ids import DEFAULT_FEATURES


def user_by_screen_name(username: str) -> tuple[str, dict, dict]:
    """Get user profile by screen name."""
    variables = {
        "screen_name": username,
        "withSafetyModeUserFields": True,
    }
    features = {
        **DEFAULT_FEATURES,
        "hidden_profile_subscriptions_enabled": True,
        "subscriptions_verification_info_is_identity_verified_enabled": True,
        "highlights_tweets_tab_ui_enabled": True,
        "responsive_web_twitter_article_notes_tab_enabled": True,
        "subscriptions_feature_can_gift_premium": True,
        "creator_subscriptions_tweet_preview_api_enabled": True,
        "responsive_web_graphql_skip_user_profile_image_extensions_enabled": False,
    }
    return "UserByScreenName", variables, features


def user_by_rest_id(user_id: str) -> tuple[str, dict, dict]:
    """Get user profile by numeric user ID."""
    variables = {
        "userId": user_id,
        "withSafetyModeUserFields": True,
    }
    return "UserByRestId", variables, DEFAULT_FEATURES


def user_tweets(user_id: str, count: int = 20, cursor: str = None) -> tuple[str, dict, dict]:
    """Get user's tweets timeline."""
    variables = {
        "userId": user_id,
        "count": count,
        "includePromotedContent": False,
        "withQuickPromoteEligibilityTweetFields": False,
        "withVoice": True,
        "withV2Timeline": True,
    }
    if cursor:
        variables["cursor"] = cursor
    return "UserTweets", variables, DEFAULT_FEATURES


def user_tweets_and_replies(user_id: str, count: int = 20, cursor: str = None) -> tuple[str, dict, dict]:
    """Get user's tweets and replies."""
    variables = {
        "userId": user_id,
        "count": count,
        "includePromotedContent": False,
        "withCommunity": True,
        "withVoice": True,
        "withV2Timeline": True,
    }
    if cursor:
        variables["cursor"] = cursor
    return "UserTweetsAndReplies", variables, DEFAULT_FEATURES


def user_likes(user_id: str, count: int = 20, cursor: str = None) -> tuple[str, dict, dict]:
    """Get tweets a user has liked."""
    variables = {
        "userId": user_id,
        "count": count,
        "includePromotedContent": False,
        "withClientEventToken": False,
        "withBirdwatchNotes": False,
        "withVoice": True,
        "withV2Timeline": True,
    }
    if cursor:
        variables["cursor"] = cursor
    return "Likes", variables, DEFAULT_FEATURES


def user_media(user_id: str, count: int = 20, cursor: str = None) -> tuple[str, dict, dict]:
    """Get user's media tweets (photos/videos/gifs)."""
    variables = {
        "userId": user_id,
        "count": count,
        "includePromotedContent": False,
        "withClientEventToken": False,
        "withBirdwatchNotes": False,
        "withVoice": True,
        "withV2Timeline": True,
    }
    if cursor:
        variables["cursor"] = cursor
    return "UserMedia", variables, DEFAULT_FEATURES


def followers(user_id: str, count: int = 20, cursor: str = None) -> tuple[str, dict, dict]:
    """Get user's followers."""
    variables = {
        "userId": user_id,
        "count": count,
        "includePromotedContent": False,
    }
    if cursor:
        variables["cursor"] = cursor
    return "Followers", variables, DEFAULT_FEATURES


def following(user_id: str, count: int = 20, cursor: str = None) -> tuple[str, dict, dict]:
    """Get accounts user is following."""
    variables = {
        "userId": user_id,
        "count": count,
        "includePromotedContent": False,
    }
    if cursor:
        variables["cursor"] = cursor
    return "Following", variables, DEFAULT_FEATURES


def blue_verified_followers(user_id: str, count: int = 20, cursor: str = None) -> tuple[str, dict, dict]:
    """Get user's verified/blue followers."""
    variables = {
        "userId": user_id,
        "count": count,
        "includePromotedContent": False,
    }
    if cursor:
        variables["cursor"] = cursor
    return "BlueVerifiedFollowers", variables, DEFAULT_FEATURES


def tweet_detail(tweet_id: str) -> tuple[str, dict, dict]:
    """Get full tweet detail with conversation thread."""
    variables = {
        "focalTweetId": tweet_id,
        "with_rux_injections": False,
        "includePromotedContent": False,
        "withCommunity": True,
        "withQuickPromoteEligibilityTweetFields": False,
        "withBirdwatchNotes": True,
        "withVoice": True,
        "withV2Timeline": True,
    }
    return "TweetDetail", variables, DEFAULT_FEATURES


def tweet_result_by_rest_id(tweet_id: str) -> tuple[str, dict, dict]:
    """Get tweet by ID (simpler than TweetDetail)."""
    variables = {
        "tweetId": tweet_id,
        "withCommunity": False,
        "includePromotedContent": False,
        "withVoice": False,
    }
    return "TweetResultByRestId", variables, DEFAULT_FEATURES


def retweeters(tweet_id: str, count: int = 20, cursor: str = None) -> tuple[str, dict, dict]:
    """Get users who retweeted a tweet."""
    variables = {
        "tweetId": tweet_id,
        "count": count,
        "includePromotedContent": False,
    }
    if cursor:
        variables["cursor"] = cursor
    return "Retweeters", variables, DEFAULT_FEATURES


def favoriters(tweet_id: str, count: int = 20, cursor: str = None) -> tuple[str, dict, dict]:
    """Get users who liked a tweet."""
    variables = {
        "tweetId": tweet_id,
        "count": count,
        "includePromotedContent": False,
    }
    if cursor:
        variables["cursor"] = cursor
    return "Favoriters", variables, DEFAULT_FEATURES


def search_timeline(query: str, count: int = 20, cursor: str = None, product: str = "Latest") -> tuple[str, dict, dict, dict]:
    """Search tweets. Returns (operation, variables, features, fieldToggles)."""
    variables = {
        "rawQuery": query,
        "count": count,
        "querySource": "typed_query",
        "product": product,
    }
    if cursor:
        variables["cursor"] = cursor
    features = {
        **DEFAULT_FEATURES,
        "rweb_video_screen_enabled": False,
        "profile_label_improvements_pcf_label_in_post_enabled": True,
        "responsive_web_profile_redirect_enabled": True,
        "premium_content_api_read_enabled": True,
        "responsive_web_grok_analyze_button_fetch_trends_enabled": True,
        "responsive_web_grok_analyze_post_followups_enabled": True,
        "responsive_web_jetfuel_frame": True,
        "responsive_web_grok_share_attachment_enabled": True,
        "responsive_web_grok_annotations_enabled": True,
        "content_disclosure_indicator_enabled": True,
        "content_disclosure_ai_generated_indicator_enabled": True,
        "responsive_web_grok_show_grok_translated_post": True,
        "responsive_web_grok_analysis_button_from_backend": True,
        "post_ctas_fetch_enabled": True,
        "responsive_web_grok_image_annotation_enabled": True,
        "responsive_web_grok_imagine_annotation_enabled": True,
        "responsive_web_grok_community_note_auto_translation_is_enabled": True,
    }
    field_toggles = {
        "withArticleRichContentState": True,
        "withArticlePlainText": False,
        "withGrokAnalyze": False,
        "withDisallowedReplyControls": False,
    }
    return "SearchTimeline", variables, features, field_toggles


def list_details(list_id: str) -> tuple[str, dict, dict]:
    """Get list metadata (name, description, member count, creator, etc.)."""
    variables = {
        "listId": list_id,
    }
    features = {
        **DEFAULT_FEATURES,
        "blue_business_profile_image_shape_enabled": False,
        "responsive_web_twitter_blue_verified_badge_is_enabled": True,
    }
    return "ListByRestId", variables, features


def list_latest_tweets(list_id: str, count: int = 20, cursor: str = None) -> tuple[str, dict, dict]:
    """Get latest tweets from a list."""
    variables = {
        "listId": list_id,
        "count": count,
    }
    if cursor:
        variables["cursor"] = cursor
    return "ListLatestTweetsTimeline", variables, DEFAULT_FEATURES


def list_members(list_id: str, count: int = 20, cursor: str = None) -> tuple[str, dict, dict]:
    """Get members of a list."""
    variables = {
        "listId": list_id,
        "count": count,
    }
    if cursor:
        variables["cursor"] = cursor
    return "ListMembers", variables, DEFAULT_FEATURES


def list_add_member(list_id: str, user_id: str) -> tuple[str, dict, dict]:
    """Add a user to a list (mutation)."""
    variables = {
        "listId": list_id,
        "userId": user_id,
    }
    return "ListAddMember", variables, DEFAULT_FEATURES


def list_remove_member(list_id: str, user_id: str) -> tuple[str, dict, dict]:
    """Remove a user from a list (mutation)."""
    variables = {
        "listId": list_id,
        "userId": user_id,
    }
    return "ListRemoveMember", variables, DEFAULT_FEATURES


def create_list(name: str, description: str = "", is_private: bool = True) -> tuple[str, dict, dict]:
    """Create a new Twitter list (mutation)."""
    variables = {
        "isPrivate": is_private,
        "name": name,
        "description": description,
    }
    return "CreateList", variables, DEFAULT_FEATURES


def users_by_rest_ids(user_ids: list[str]) -> tuple[str, dict, dict]:
    """Get multiple user profiles by numeric IDs (batch)."""
    variables = {
        "userIds": user_ids,
    }
    return "UsersByRestIds", variables, DEFAULT_FEATURES


def trends(woeid: str = "1") -> tuple[str, dict, dict]:
    """Get trending topics via ExplorePage GraphQL.

    Args:
        woeid: Where On Earth ID for location filtering.
               1=Worldwide, 23424977=US, 23424975=UK, etc.
    """
    import json
    context = {}
    if woeid and woeid != "1":
        context["place"] = {"id": woeid}
    variables = {
        "cursor": "",
        "context": json.dumps(context),
    }
    features = {
        **DEFAULT_FEATURES,
        "responsive_web_grok_analyze_button_fetch_trends_enabled": True,
        "responsive_web_grok_analyze_post_followups_enabled": True,
        "responsive_web_grok_share_attachment_enabled": True,
        "responsive_web_grok_annotations_enabled": True,
        "premium_content_api_read_enabled": True,
    }
    return "ExplorePage", variables, features
