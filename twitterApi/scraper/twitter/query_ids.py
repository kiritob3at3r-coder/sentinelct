"""
Twitter GraphQL QueryID registry.
LAST UPDATED: 2026-04-01
These WILL change. The query_id_updater.py auto-detects changes.
"""

QUERY_IDS = {
    # User endpoints
    "UserByScreenName": "IGgvgiOx4QZndDHuD3x9TQ",
    "UserByRestId": "VQfQ9wwYdk6j_u2O4vt64Q",
    "UserTweets": "FOlovQsiHGDls3c0Q_HaSQ",
    "UserTweetsAndReplies": "EJTxTKSH-byy7X46AhtKeA",
    "UserMedia": "SjiAp7wyuCUBkKAJJObU8w",
    "Followers": "-FpGYzBsUxUOecYYfso0yA",
    "Following": "UCFedrkjMz7PeEAWCWhqFw",
    "BlueVerifiedFollowers": "qh6gRP9SyBUquOPoyQD7wg",
    # Tweet endpoints
    "TweetResultByRestId": "sBoAB5nqJTOyR9sZ5qVLsw",
    "TweetDetail": "CysGzLIZa76UzZ3WTe-Bhg",
    "Retweeters": "X9SKXp5cKFn5YnQGazoxfg",  # DEPRECATED - removed from Twitter frontend
    "Favoriters": "vcTrPlh9ovFDQejz22q9vg",  # may be lazy-loaded / unchanged
    "Likes": "jTVU5QdKqziEc4GsLNvhMQ",
    "TweetResultsByRestIds": "B3F9uRHu_kwtjyEnZNyVAg",
    # Search
    "SearchTimeline": "GcXk9vN_d1jUfHNqLacXQA",
    # Lists
    "ListByRestId": "t9AbdyHaJVfjL9jsODwgpQ",
    "ListLatestTweetsTimeline": "2CnXKYx36ZLhtC9y6mV7Uw",
    "ListMembers": "nDg5EjzQpNlS7cYxjyqRIQ",
    "ListSubscribers": "ZqlV1U9JhXchPUXTZQAz9Q",
    # List management (mutations — internal use only)
    "CreateList": "UQRa0jJ9doxGEIQRea1Y0w",
    "DeleteList": "UnN9Th1BDbeLjpgjGSpL3Q",
    "ListAddMember": "vWPi0CTMoPFsjsL6W4IynQ",
    "ListRemoveMember": "cAGvZIu7SW0YlLYynz3VYA",
    # Trends / Explore
    "GenericTimelineById": "vQ9kgVqJANpRIFMV5jq2aw",
    "ExplorePage": "gvPZTpBkahm30iCwpnszng",
    # Batch
    "UsersByRestIds": "a74irv24XPYDjy5LSNQUXg",
    "UsersByScreenNames": "BDxiyyoNcdR0I_mJcryMLA",
    # Misc
    "Viewer": "_8ClT24oZ8tpylf_OSuNdg",
}

BEARER_TOKEN = "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA"

# Default features object sent with most GraphQL requests
DEFAULT_FEATURES = {
    "rweb_tipjar_consumption_enabled": True,
    "responsive_web_graphql_exclude_directive_enabled": True,
    "verified_phone_label_enabled": False,
    "creator_subscriptions_tweet_preview_api_enabled": True,
    "responsive_web_graphql_timeline_navigation_enabled": True,
    "responsive_web_graphql_skip_user_profile_image_extensions_enabled": False,
    "communities_web_enable_tweet_community_results_fetch": True,
    "c9s_tweet_anatomy_moderator_badge_enabled": True,
    "articles_preview_enabled": True,
    "responsive_web_edit_tweet_api_enabled": True,
    "graphql_is_translatable_rweb_tweet_is_translatable_enabled": True,
    "view_counts_everywhere_api_enabled": True,
    "longform_notetweets_consumption_enabled": True,
    "responsive_web_twitter_article_tweet_consumption_enabled": True,
    "tweet_awards_web_tipping_enabled": False,
    "creator_subscriptions_quote_tweet_preview_enabled": False,
    "freedom_of_speech_not_reach_fetch_enabled": True,
    "standardized_nudges_misinfo": True,
    "tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled": True,
    "rweb_video_timestamps_enabled": True,
    "longform_notetweets_rich_text_read_enabled": True,
    "longform_notetweets_inline_media_enabled": True,
    "responsive_web_enhance_cards_enabled": False,
}

# Operations that use POST instead of GET
MUTATIONS = {"CreateList", "DeleteList", "ListAddMember", "ListRemoveMember"}
POST_QUERIES = {"SearchTimeline", "Followers", "UserTweetsAndReplies"}  # Queries that require POST
