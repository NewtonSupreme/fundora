import type { Nav } from "../App";
import { SKIN, ShipmentTracker, VEHICLE_ICON, VehicleShot } from "../components/Delivery";
import { ProductPhoto } from "../components/Art";
import { ConnectPrompt, Empty, PageHeader, Panel, SectionTitle } from "../components/ui";
import { tt } from "../i18n";
import { DEPART, etaText, progressOf, type Shipment, STAGES, stageOf, useShipments, type Vehicle, VEHICLES } from "../lib/delivery";
import { date } from "../lib/format";
import { useFundora } from "../lib/store";

export function DeliveryPage({ nav, query }: { nav: Nav; query: string }) {
  const { wallet, keyHash } = useFundora();
  const { list, now } = useShipments(keyHash);
  const live = list.filter((s) => progressOf(s, now) < 1);
  const delivered = list.filter((s) => progressOf(s, now) >= 1);
  const selected = list.find((s) => s.id === query) ?? live[0] ?? list[0];
  const pick = (s: Shipment) => nav.go("envios", s.id);

  return (
    <>
      <PageHeader
        doodle="unboxing"
        title={tt("Mis envíos")}
        subtitle={tt("Sigue en vivo lo que compraste. El tamaño del paquete decide si va en moto, en carro o en camión.")}
      />
      <Panel>
        {!wallet || !keyHash ? (
          <ConnectPrompt onConnect={nav.openWallet} />
        ) : list.length === 0 ? (
          <Empty
            doodle="strolling"
            title={tt("Aún no tienes envíos")}
            body={tt("Cuando compres un producto físico, aquí lo sigues en vivo: en moto, carro o camión según el paquete.")}
            action={tt("Explorar ofertas")}
            onAction={() => nav.go("explorar")}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            {selected && (
              <div key={selected.id} className="rise min-w-0">
                <ShipmentTracker s={selected} owner={keyHash} now={now} />
              </div>
            )}
            <aside className="flex flex-col gap-5">
              {live.length > 0 && <ShipmentList title={tt("En camino")} items={live} now={now} selected={selected?.id} onPick={pick} />}
              {delivered.length > 0 && <ShipmentList title={tt("Entregados")} items={delivered} now={now} selected={selected?.id} onPick={pick} />}
            </aside>
          </div>
        )}

        <section className="mt-10">
          <SectionTitle title={tt("Cómo elegimos el vehículo")} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {(["moto", "carro", "camion"] as Vehicle[]).map((id) => {
              const v = VEHICLES[id];
              const skin = SKIN[id];
              return (
                <div key={id} className={`flex items-center gap-4 rounded-[1.6rem] p-4 ${skin.card}`}>
                  <span className={`grid h-[84px] w-[124px] shrink-0 place-items-center overflow-hidden rounded-2xl ${skin.tile}`}>
                    <VehicleShot vehicle={id} className="h-[80px] w-[120px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-[18px] font-bold tracking-tight">{v.name}</p>
                    <p className={`text-[13px] ${skin.sub}`}>{tt("{0} · {1}", v.size, v.capacity.toLowerCase())}</p>
                    <p className={`mt-1 text-[13px] ${skin.sub}`}>{id === "camion" ? tt("Entre ciudades, en 1 o 2 días.") : id === "carro" ? tt("Por avenidas, en un par de horas.") : tt("Por la ciudad, en menos de una hora.")}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </Panel>
    </>
  );
}

function ShipmentList({ title, items, now, selected, onPick }: { title: string; items: Shipment[]; now: number; selected?: string; onPick: (s: Shipment) => void }) {
  return (
    <div className="card p-3">
      <p className="px-2 pb-2 pt-1 text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate">{title}</p>
      <ul className="flex flex-col gap-1">
        {items.map((s) => {
          const v = VEHICLES[s.vehicle];
          const Icon = VEHICLE_ICON[s.vehicle];
          const p = progressOf(s, now);
          const done = p >= 1;
          const on = s.id === selected;
          return (
            <li key={s.id}>
              <button
                onClick={() => onPick(s)}
                aria-current={on ? "true" : undefined}
                className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition ${on ? "bg-fog ring-2 ring-ink" : "hover:bg-fog"}`}
              >
                <span className="relative shrink-0">
                  <ProductPhoto image={s.image} className="h-14 w-14 rounded-xl" />
                  <span className="absolute -bottom-1.5 -right-1.5 grid h-7 w-7 place-items-center rounded-full ring-2 ring-white" style={{ background: v.accent, color: v.onAccent }}>
                    <Icon size={15} weight="fill" />
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-bold">{s.name}</span>
                  <span className="block truncate text-[12.5px] text-slate">
                    {done ? tt("Entregado el {0}", date(s.createdAt + s.durationMs)) : `${STAGES[stageOf(p)]!.title} · ${etaText(s, now)}`}
                  </span>
                  {!done && (
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-mist">
                      <span className={`block h-full rounded-full ${p >= DEPART ? "live-bar" : ""}`} style={{ width: `${Math.round(p * 100)}%`, backgroundColor: v.accent, transition: "width 1s linear" }} />
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
