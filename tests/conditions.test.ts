import { describe, expect, it } from "vitest";
import { parseTideXml } from "@/lib/conditions";

const EXTREMES = `<tide>
<service cominfo="Vedlikehold"/>
<locationdata>
<location name="Bergen" code="BGO" latitude="60.390000" longitude="5.320000" delay="0" factor="1.00" obsname="Bergen" obscode="BGO" descr="Tidevann fra Bergen"/>
<reflevelcode>CD</reflevelcode>
<data type="prediction" unit="cm" qualityFlag="1">
<waterlevel value="59.5" time="2026-12-03T00:02:00+01:00" flag="low"/>
<waterlevel value="136.0" time="2026-12-03T06:14:00+01:00" flag="high"/>
</data>
<data type="observation" unit="cm">
<waterlevel value="61.2" time="2026-12-03T00:00:00+01:00"/>
</data>
</locationdata>
</tide>`;

const INLAND = `<tide>
<locationdata>
<nodata info="Beklager, det finnes ikke data om vannstand for N61°0.0&apos;  E9°0.0&apos;. Dette skyldes at stedet ligger for langt fra kysten."/>
</locationdata>
</tide>`;

describe("parseTideXml", () => {
  it("reads the station and each data set", () => {
    const parsed = parseTideXml(EXTREMES);
    expect(parsed.station).toBe("Bergen");
    expect(parsed.nodata).toBeNull();
    expect(parsed.sets.prediction).toEqual([
      { time: "2026-12-03T00:02:00+01:00", value: 59.5, flag: "low" },
      { time: "2026-12-03T06:14:00+01:00", value: 136, flag: "high" },
    ]);
    expect(parsed.sets.observation).toEqual([{ time: "2026-12-03T00:00:00+01:00", value: 61.2, flag: null }]);
  });

  it("reports positions without tide data", () => {
    const parsed = parseTideXml(INLAND);
    expect(parsed.station).toBeNull();
    expect(parsed.nodata).toContain("N61°0.0'");
    expect(parsed.sets).toEqual({});
  });
});
