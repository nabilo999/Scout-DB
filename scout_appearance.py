"""Public club branding and player images keyed by the datasets' provider IDs."""

from collections import Counter
from functools import lru_cache
from html.parser import HTMLParser
from io import BytesIO
import json
import re
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from PIL import Image


# Sofascore uses different addresses for team metadata and images.
SOFASCORE = "https://api.sofascore.com/api/v1"
SOFASCORE_IMAGES = "https://img.sofascore.com/api/v1"
# Transfermarkt supplies fallback player profiles and club badges.
TRANSFERMARKT = "https://www.transfermarkt.com"
TRANSFERMARKT_BADGES = "https://tmssl.akamaized.net/images/wappen/head"
MEDIA_LIMIT = 512 * 1024


def fetch(url):
    # Identify Scout DB to the provider and set a timeout on network operations.
    with urlopen(Request(url, headers={"User-Agent": "Scout DB"}), timeout=4) as response:
        # Read at most 512 KiB. The caller decides how to interpret the bytes.
        return response.read(MEDIA_LIMIT)


def text_on(color):
    # Each pair of hex digits gives the red, green, or blue component.
    # Convert each component from the 0 to 255 range to the 0 to 1 range.
    channels = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    # Convert the RGB values to a scale that can measure brightness.
    linear = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in channels]
    # Weight the color channels by how much they contribute to apparent brightness.
    luminance = sum(channel * weight for channel, weight in zip(linear, (.2126, .7152, .0722)))
    # Use black text on brighter backgrounds and white text on darker ones.
    return "#000000" if luminance > .179 else "#ffffff"


def badge_accent(url):
    # Pillow opens the downloaded badge from bytes held in memory.
    with Image.open(BytesIO(fetch(url))) as image:
        # Only inspect images small enough to be reasonable club badges.
        if image.width > 1024 or image.height > 1024:
            return None
        # RGBA gives every pixel a color and an opacity. Sample a thumbnail
        # so finding the dominant color requires fewer pixels.
        pixels = image.convert("RGBA")
        pixels.thumbnail((64, 64))
        # Group close shades into buckets of 32. Count only pixels that
        # are mostly opaque and have enough color to serve as an accent.
        colors = Counter(
            (red // 32 * 32 + 16, green // 32 * 32 + 16, blue // 32 * 32 + 16)
            for red, green, blue, alpha in pixels.getdata()
            if alpha > 220 and max(red, green, blue) - min(red, green, blue) >= 55
        )
    if colors:
        # Turn the most common RGB color bucket back into a CSS hex color.
        return "#" + "%02x%02x%02x" % colors.most_common(1)[0][0]
    return None


# Remember recent lookups by the pair of club IDs while the process runs.
@lru_cache(maxsize=256)
def club_palette(sofascore_id, transfermarkt_id):
    color = None
    if sofascore_id is not None:
        try:
            # Decode the provider's JSON and accept a normal six-digit hex color.
            team = json.loads(fetch(f"{SOFASCORE}/team/{sofascore_id}"))["team"]
            primary = (team.get("teamColors") or {}).get("primary")
            if isinstance(primary, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", primary):
                color = primary
        except (OSError, ValueError, KeyError):
            # If the provider request fails, continue to the fallback below.
            pass
    if color is None and transfermarkt_id is not None:
        try:
            # Estimate an accent from the Transfermarkt badge when needed.
            color = badge_accent(f"{TRANSFERMARKT_BADGES}/{transfermarkt_id}.png")
        except (OSError, ValueError):
            pass
    # A missing palette comes back as null values in the JSON response.
    return {"primary": color, "text": text_on(color) if color else None}


class ProfileImage(HTMLParser):
    def __init__(self):
        # Initialize Python's HTML parser and a slot to hold the portrait URL.
        super().__init__()
        self.image = None

    def handle_starttag(self, tag, attrs):
        # The parser calls this for each opening HTML tag. Turning the
        # attributes into a dictionary lets us read fields such as class and src.
        fields = dict(attrs)
        if tag == "meta" and fields.get("property") == "og:image":
            # This tag declares the image for previews of the profile link.
            self.image = fields.get("content")
        if tag == "img" and "data-header__profile-image" in fields.get("class", "").split():
            # The profile photo itself can supply a more specific URL.
            self.image = fields.get("src") or self.image


# Reuse recent Transfermarkt portrait lookups, including unavailable results.
@lru_cache(maxsize=512)
def transfermarkt_portrait(player_id):
    try:
        profile = ProfileImage()
        # Download the profile page, decode it as text, and hand it to the parser.
        profile.feed(fetch(f"{TRANSFERMARKT}/-/profil/spieler/{player_id}").decode("utf-8", "replace"))
        if profile.image:
            image = urlsplit(profile.image)
            # Accept HTTPS images from the expected provider hosts when the
            # file path says the portrait belongs to the requested player ID.
            if (image.scheme == "https"
                    and image.hostname in {"img.a.transfermarkt.technology", "tmssl.akamaized.net"}
                    and re.fullmatch(rf"/portrait/(?:header|big|medium)/{player_id}-\d+\.(?:jpg|png|webp)", image.path)):
                return profile.image
    except (OSError, ValueError):
        # An unavailable profile lets the frontend fall back to a placeholder.
        pass
    return None
