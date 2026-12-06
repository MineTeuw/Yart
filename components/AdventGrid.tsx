import {
  Boxes,
  CloudSnow,
  CloudSun,
  Eye,
  Gem,
  MessageCircle,
  Monitor,
  MousePointerClick,
  Share2,
  ShieldCheck,
  Snowflake,
  Tags,
  Users,
} from "lucide-react";

const gifts = [
  { day: 1, title: "Auto Totem", text: "Never drop below a totem again.", icon: ShieldCheck },
  { day: 2, title: "Auto Crystal", text: "Crystals placed, charged and broken cleanly.", icon: Gem },
  { day: 3, title: "Storage ESP", text: "See every chest through the snow.", icon: Boxes },
  { day: 4, title: "Name Tags", text: "Health, ping and distance at a glance.", icon: Tags },
  { day: 5, title: "Free Look", text: "Look around without turning your body.", icon: Eye },
  { day: 6, title: "Fast Place", text: "Place blocks and use items faster.", icon: MousePointerClick },
  { day: 7, title: "HUD", text: "FPS, coords, hotkeys and staff alerts.", icon: Monitor },
  { day: 8, title: "Config Codes", text: "Share a whole setup in five digits.", icon: Share2 },
  { day: 9, title: "Friends", text: "Never hit a friend again, on any module.", icon: Users },
  { day: 10, title: "Atmosphere", text: "Snow, ash, petals and more.", icon: CloudSnow },
  { day: 11, title: "Weather", text: "Clear skies on command.", icon: CloudSun },
  { day: 12, title: "Discord Presence", text: "Show you're playing with Yart.", icon: MessageCircle },
];

export default function AdventGrid() {
  return (
    <div className="advent-grid">
      {gifts.map((gift) => {
        const Icon = gift.icon;
        return (
          <div className="advent-card" tabIndex={0} key={gift.day}>
            <div className="advent-inner">
              <div className="advent-face advent-front">
                <span className="advent-number">{String(gift.day).padStart(2, "0")}</span>
                <Snowflake className="advent-snow" size={18} />
                <span className="advent-label">{gift.title}</span>
              </div>
              <div className="advent-face advent-back">
                <Icon size={20} />
                <p>{gift.text}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
