# Bridge height observations — design retained

Prefer official bridge information where source, level reference and validity can be established. EuRIS already offers bridge objects, water levels and bridge clearances: https://www.eurisportal.eu/content/about/api . Continuous integration requires authentication; coverage and freshness must be checked per bridge. Existing Nautic static limits are route constraints, not proof of today's actual air clearance.

At one crossing location and one observation time:

    bottom_to_bridge = local_water_depth + actual_water_to_bridge_clearance

Sonar range requires correcting immersion and any inclination before treating it as water depth. The depth and clearance must correspond to the same part of the navigable opening. A nominal clearance at a reference water level cannot simply be added to today's depth.

Given a verified local reference and a comparable current water level:

    current_clearance = reference_clearance - (current_level - reference_level)

Required record: bridge identifier and opening, GPS/PK, observation timestamp, water depth and sensor corrections, clearance, level/reference datum, official source and source timestamp, method, precision and quality flag. Keep actual observations separate from inferred values and test data. Sedimentation/dredging can change the bottom-to-bridge distance; it is not a permanent vertical datum.

A complementary online observations table may be useful for field measurements; do not duplicate the official bridge catalogue or publish unverified inferred clearances. Cloud table and bridge calculation UI are not implemented in this preparation. No fictitious bridge readings have been inserted.
