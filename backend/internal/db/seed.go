package db

import (
	"context"
	"encoding/json"
	"fmt"
	"log"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/ntat/kale-taps-backend/internal/config"
	"golang.org/x/crypto/bcrypt"
)

func Seed(ctx context.Context, pool *pgxpool.Pool, cfg config.Config) error {
	if err := seedAdmin(ctx, pool, cfg); err != nil {
		return err
	}
	if err := seedSettings(ctx, pool); err != nil {
		return err
	}
	if err := seedCatalog(ctx, pool); err != nil {
		return err
	}
	return nil
}

func seedAdmin(ctx context.Context, pool *pgxpool.Pool, cfg config.Config) error {
	var count int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM users WHERE admin_id = $1 OR email = $2`, cfg.AdminID, cfg.AdminEmail).Scan(&count); err != nil {
		return fmt.Errorf("check admin user: %w", err)
	}
	if count > 0 {
		return nil
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(cfg.AdminPassword), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("hash admin password: %w", err)
	}

	_, err = pool.Exec(ctx,
		`INSERT INTO users (admin_id, email, name, password_hash, role) VALUES ($1, $2, $3, $4, 'admin')`,
		cfg.AdminID, cfg.AdminEmail, "Neena Tools Admin", string(hash),
	)
	if err != nil {
		return fmt.Errorf("insert admin user: %w", err)
	}
	log.Printf("Seeded default admin user (admin_id=%s, email=%s)", cfg.AdminID, cfg.AdminEmail)
	return nil
}

func seedSettings(ctx context.Context, pool *pgxpool.Pool) error {
	defaults := map[string]any{
		"branding": map[string]any{
			"business_name":    "Neena Tools & Traders",
			"popular_name":     "Kale Taps",
			"tagline":          "Precision Cutting Tools, Threading Taps & Industrial Machining Solutions",
			"hero_headline":    "Precision Threading & Cutting Tooling Built for Industry.",
			"hero_subheadline": "Serving workshops, CNC job shops, and manufacturing plants with new & inspected surplus Taps, Drills, Endmills, and Carbide Inserts.",
			"gst_number":       "27AABCN0000K1Z5",
			"established_year": "1998",
		},
		"shop_locations": []map[string]any{
			{
				"id":        "main-showroom",
				"badge":     "Flagship Counter",
				"name":      "Main Counter — Kale Taps (Flagship Shop)",
				"address":   "Shop No. 14, Industrial Tool Market, MIDC Road, Bhosari",
				"city":      "Pune, Maharashtra 411026",
				"phone":     "+91 98220 00112",
				"hours":     "Mon – Sat: 9:30 AM – 7:30 PM",
				"notes":     "Walk-in thread gauge check, urgent breakdown supply & counter pickup.",
				"image_url": "/images/shop-flagship.png",
				"map_url":   "https://maps.google.com/?q=Bhosari+MIDC+Pune",
			},
			{
				"id":        "godown-branch",
				"badge":     "Wholesale & Surplus Depot",
				"name":      "Wholesale & Surplus Tooling Depot",
				"address":   "Plot G-28, Machine Tool Galli, Pimpri Industrial Area",
				"city":      "Pimpri-Chinchwad, Maharashtra 411018",
				"phone":     "+91 98220 00113",
				"hours":     "Mon – Sat: 10:00 AM – 7:00 PM",
				"notes":     "Bulk workshop dispatches, surplus lot inspection & factory orders.",
				"image_url": "/images/taps-hero.jpg",
				"map_url":   "https://maps.google.com/?q=Pimpri+Industrial+Area+Pune",
			},
		},
		"contact_info": map[string]any{
			"email":          "enquiries@kaletaps.com",
			"primary_phone":  "+91 98220 00112",
			"whatsapp":       "+91 98220 00112",
			"counter_hours":  "Mon – Sat · 9:30 AM – 7:30 PM",
			"response_sla":   "Quotes & stock confirmation within 2 business hours",
		},
		"about_content": map[string]any{
			"eyebrow": "Our Industrial Heritage",
			"summary": "Neena Tools & Traders — popularly known across the industrial belt as Kale Taps — has been a trusted source for high-precision metal cutting tools for over two decades.",
			"mission": "Whether your floor needs brand-new factory-sealed HSS-E & solid carbide tooling or rigorously inspected old/surplus taps and drills for cost-efficient production, we deliver verified tolerances and fast local dispatch.",
			"image_url": "/images/endmills-studio.jpg",
			"gst_card_title": "GST Registered B2B Industrial Supplier",
			"highlights": []string{
				"Ready stock of Metric, UNC, UNF, BSW, BSP & NPT threading taps",
				"Dual-condition supply: Brand New & Inspected Old/Surplus tooling",
				"Bulk workshop quotes and single-piece urgent breakdown supply",
				"DIN, ISO & IS standard dimensional verification before dispatch",
			},
			"pillars": []map[string]string{
				{
					"title":       "Verified Tolerances",
					"description": "Every tap pitch, drill runout, and carbide insert edge is inspected before reaching our counter bins.",
				},
				{
					"title":       "New & Old Condition Options",
					"description": "Choose factory-fresh OEM tools for critical CNC runs or inspected surplus/old tools to cut job-shop tooling cost.",
				},
				{
					"title":       "Local Counter Trust",
					"description": "Known across workshops as Kale Taps — personal technical guidance, urgent breakdown sourcing, and transparent quotes.",
				},
			},
		},
	}

	for key, val := range defaults {
		raw, err := json.Marshal(val)
		if err != nil {
			return err
		}
		_, err = pool.Exec(ctx,
			`INSERT INTO site_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING`,
			key, raw,
		)
		if err != nil {
			return fmt.Errorf("seed setting %s: %w", key, err)
		}
	}
	return nil
}

func seedCatalog(ctx context.Context, pool *pgxpool.Pool) error {
	var catCount int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM categories`).Scan(&catCount); err != nil {
		return fmt.Errorf("check categories: %w", err)
	}
	if catCount > 0 {
		return nil
	}

	type subSeed struct {
		Name        string
		Slug        string
		Description string
		SortOrder   int
	}
	type catSeed struct {
		Name        string
		Slug        string
		Description string
		ToolType    string
		SortOrder   int
		Subs        []subSeed
	}

	cats := []catSeed{
		{
			Name:        "Taps",
			Slug:        "taps",
			Description: "Precision HSS, HSS-E, and Carbide internal threading taps across Metric, Imperial, and Pipe standards.",
			ToolType:    "tap",
			SortOrder:   1,
			Subs: []subSeed{
				{Name: "Hand Taps", Slug: "hand-taps", Description: "Taper, second, and bottoming 3-piece sets for manual & maintenance threading.", SortOrder: 1},
				{Name: "Spiral Point Taps", Slug: "spiral-point-taps", Description: "Gun taps pushing chips forward for high-speed through-hole CNC tapping.", SortOrder: 2},
				{Name: "Spiral Flute Taps", Slug: "spiral-flute-taps", Description: "Helical flute evacuation for blind holes in ductile steels and aluminum.", SortOrder: 3},
				{Name: "Pipe & BSP Taps", Slug: "pipe-bsp-taps", Description: "BSP, BSPT, NPT, and NPSF thread forms for hydraulic and pneumatic manifolds.", SortOrder: 4},
			},
		},
		{
			Name:        "Drills",
			Slug:        "drills",
			Description: "High-concentricity twist drills, solid carbide drills, and indexable U-drills for tough alloys.",
			ToolType:    "drill",
			SortOrder:   2,
			Subs: []subSeed{
				{Name: "HSS Twist Drills", Slug: "hss-twist-drills", Description: "Jobber, stub, and taper-shank M2/M35 cobalt twist drills.", SortOrder: 1},
				{Name: "Solid Carbide Drills", Slug: "solid-carbide-drills", Description: "3xD, 5xD, and 8xD internal-coolant carbide drills for CNC production.", SortOrder: 2},
				{Name: "Center & Spot Drills", Slug: "center-spot-drills", Description: "60-degree combined center drills and 90/120-degree NC spotting drills.", SortOrder: 3},
				{Name: "Indexable U-Drills", Slug: "indexable-u-drills", Description: "Insert-type water-hole drills for rapid large-diameter holemaking.", SortOrder: 4},
			},
		},
		{
			Name:        "Endmills",
			Slug:        "endmills",
			Description: "4-flute, 2-flute, ball nose, and roughing milling cutters for die-mold and general machining.",
			ToolType:    "endmill",
			SortOrder:   3,
			Subs: []subSeed{
				{Name: "Square Endmills", Slug: "square-endmills", Description: "Flat-bottom micro-grain carbide & HSS-Co8 endmills for slotting and profiling.", SortOrder: 1},
				{Name: "Ball Nose Endmills", Slug: "ball-nose-endmills", Description: "2-flute and 4-flute hemispherical cutters for 3D contouring and mold cavities.", SortOrder: 2},
				{Name: "Corner Radius Endmills", Slug: "corner-radius-endmills", Description: "Reinforced bull-nose edge geometry for hardened steels up to 62 HRC.", SortOrder: 3},
				{Name: "Roughing Endmills", Slug: "roughing-endmills", Description: "Corrugated chip-breaker profiles for high metal removal rates.", SortOrder: 4},
			},
		},
		{
			Name:        "Inserts",
			Slug:        "inserts",
			Description: "Indexable ISO carbide turning, milling, threading, and grooving inserts in P, M, K, and S grades.",
			ToolType:    "insert",
			SortOrder:   4,
			Subs: []subSeed{
				{Name: "Turning Inserts", Slug: "turning-inserts", Description: "CNMG, WNMG, TNMG, DNMG, and CCMT positive/negative lathe inserts.", SortOrder: 1},
				{Name: "Milling Inserts", Slug: "milling-inserts", Description: "APMT, APKT, SEMT, and RDMT face & shoulder milling inserts.", SortOrder: 2},
				{Name: "Threading Inserts", Slug: "threading-inserts", Description: "16ER / 16IR full-profile and partial-profile 60° & 55° threading inserts.", SortOrder: 3},
				{Name: "Grooving Inserts", Slug: "grooving-inserts", Description: "MGMN and parting-off double-ended precision grooving inserts.", SortOrder: 4},
			},
		},
	}

	catIDs := make(map[string]int)
	subIDs := make(map[string]int)

	for _, c := range cats {
		var cid int
		err := pool.QueryRow(ctx,
			`INSERT INTO categories (name, slug, description, tool_type, sort_order) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
			c.Name, c.Slug, c.Description, c.ToolType, c.SortOrder,
		).Scan(&cid)
		if err != nil {
			return fmt.Errorf("seed category %s: %w", c.Name, err)
		}
		catIDs[c.Slug] = cid

		for _, s := range c.Subs {
			var sid int
			err := pool.QueryRow(ctx,
				`INSERT INTO subcategories (category_id, name, slug, description, sort_order) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
				cid, s.Name, s.Slug, s.Description, s.SortOrder,
			).Scan(&sid)
			if err != nil {
				return fmt.Errorf("seed subcategory %s: %w", s.Name, err)
			}
			subIDs[s.Slug] = sid
		}
	}

	type prodSeed struct {
		CatSlug   string
		SubSlug   string
		Name      string
		Slug      string
		SKU       string
		Brand     string
		ShortDesc string
		Desc      string
		ImageURL  string
		PriceNew  float64
		PriceOld  float64
		CondAvail string
		Specs     map[string]string
		Featured  bool
	}

	products := []prodSeed{
		{
			CatSlug: "taps", SubSlug: "spiral-flute-taps",
			Name: "M10 x 1.5 HSS-E TiN Spiral Flute Tap (DIN 371)",
			Slug: "m10-15-hsse-tin-spiral-flute-tap",
			SKU:  "KT-TAP-M10SF", Brand: "Totem / Addison",
			ShortDesc: "40° helix blind-hole machine tap with Titanium Nitride gold coating for stainless & alloy steel.",
			Desc:      "Engineered for uninterrupted chip evacuation in blind-hole CNC rigid tapping. Available in factory-sealed New condition and inspected Old/Surplus grade with verified pitch diameter.",
			ImageURL:  "/images/taps-hero.jpg", PriceNew: 890, PriceOld: 460, CondAvail: "both", Featured: true,
			Specs: map[string]string{"Size": "M10 x 1.5", "Material": "HSS-E (M35 Cobalt)", "Coating": "TiN Gold", "Flutes": "3 Spiral (40°)", "Standard": "DIN 371 / ISO 2 (6H)"},
		},
		{
			CatSlug: "taps", SubSlug: "spiral-point-taps",
			Name: "M8 x 1.25 HSS-E Spiral Point Gun Tap",
			Slug: "m8-125-hsse-spiral-point-tap",
			SKU:  "KT-TAP-M8SP", Brand: "Miranda / OSG",
			ShortDesc: "Forward-chip-driving machine tap ideal for high-speed through-hole production.",
			Desc:      "Designed with a shallow straight flute and angled spiral point to push swarf ahead of the cut, minimizing tap breakage on through-holes.",
			ImageURL:  "/images/taps-hero.jpg", PriceNew: 640, PriceOld: 340, CondAvail: "both", Featured: true,
			Specs: map[string]string{"Size": "M8 x 1.25", "Material": "HSS-E", "Coating": "Steam Oxide / Bright", "Flutes": "3 Straight + Spiral Point", "Standard": "DIN 371"},
		},
		{
			CatSlug: "taps", SubSlug: "hand-taps",
			Name: "M12 x 1.75 HSS 3-Piece Hand Tap Set",
			Slug: "m12-175-hss-hand-tap-set",
			SKU:  "KT-TAP-M12HT", Brand: "Addison",
			ShortDesc: "Matched Taper, Second, and Bottoming set for maintenance, die repair, and manual tapping.",
			Desc:      "Precision-ground M2 HSS hand tap trio with square drive shanks for reliable manual alignment and thread chasing.",
			ImageURL:  "/images/taps-hero.jpg", PriceNew: 1150, PriceOld: 620, CondAvail: "both", Featured: false,
			Specs: map[string]string{"Size": "M12 x 1.75", "Set": "Taper + Second + Plug", "Material": "M2 HSS", "Standard": "IS 6175 / DIN 352"},
		},
		{
			CatSlug: "taps", SubSlug: "pipe-bsp-taps",
			Name: "1/2\" - 14 BSP Parallel Pipe Tap",
			Slug: "half-inch-bsp-pipe-tap",
			SKU:  "KT-TAP-BSP12", Brand: "Totem",
			ShortDesc: "55° Whitworth form parallel pipe thread tap for hydraulic blocks and brass fittings.",
			Desc:      "Clean-cutting 4-flute BSP (G 1/2) tap suitable for cast iron manifolds, mild steel blocks, and non-ferrous valves.",
			ImageURL:  "/images/taps-hero.jpg", PriceNew: 1480, PriceOld: 790, CondAvail: "both", Featured: false,
			Specs: map[string]string{"Size": "G 1/2\" - 14 TPI", "Thread Form": "55° BSP", "Material": "HSS-M2", "Flutes": "4 Straight"},
		},
		{
			CatSlug: "drills", SubSlug: "solid-carbide-drills",
			Name: "8.5mm 5xD Solid Carbide Internal Coolant Drill",
			Slug: "85mm-5xd-solid-carbide-coolant-drill",
			SKU:  "KT-DRL-85SC", Brand: "YG-1 / Guhring",
			ShortDesc: "Through-coolant AlTiN coated micro-grain carbide drill for high-feed CNC holemaking.",
			Desc:      "Delivers tight H7–H8 hole tolerances at 3x higher cutting speeds than HSS. Both brand-new and reground/inspected surplus stock available.",
			ImageURL:  "/images/drills-studio.jpg", PriceNew: 3250, PriceOld: 1650, CondAvail: "both", Featured: true,
			Specs: map[string]string{"Diameter": "8.5 mm (M10 Tap Drill)", "Depth": "5xD", "Material": "Sub-Micron Carbide", "Coating": "AlTiN", "Point Angle": "140°"},
		},
		{
			CatSlug: "drills", SubSlug: "hss-twist-drills",
			Name: "6.8mm M35 Cobalt Jobber Twist Drill (DIN 338)",
			Slug: "68mm-m35-cobalt-twist-drill",
			SKU:  "KT-DRL-68CO", Brand: "Addison",
			ShortDesc: "5% Cobalt HSS-E twist drill built for stainless steel 304/316 and tough alloy steels.",
			Desc:      "135° split point self-centers without walking on curved or hardened surfaces. Standard M8 x 1.25 tapping drill diameter.",
			ImageURL:  "/images/drills-studio.jpg", PriceNew: 310, PriceOld: 165, CondAvail: "both", Featured: false,
			Specs: map[string]string{"Diameter": "6.8 mm", "Material": "HSS-Co5 (M35)", "Point": "135° Split Point", "Standard": "DIN 338"},
		},
		{
			CatSlug: "drills", SubSlug: "indexable-u-drills",
			Name: "25mm 3xD Indexable U-Drill (SPMG Insert Type)",
			Slug: "25mm-3xd-indexable-u-drill",
			SKU:  "KT-DRL-25UD", Brand: "Korloy / TaeguTec",
			ShortDesc: "Through-coolant alloy steel U-drill body with twin SPMG07T308 insert pockets.",
			Desc:      "Eliminates pre-drilling and enables rapid 25mm roughing on CNC lathes and VMCs.",
			ImageURL:  "/images/drills-studio.jpg", PriceNew: 6800, PriceOld: 3900, CondAvail: "both", Featured: true,
			Specs: map[string]string{"Diameter": "25.0 mm", "Depth": "3xD (75mm)", "Shank": "25mm Weldon", "Insert": "SPMG07T308"},
		},
		{
			CatSlug: "endmills", SubSlug: "square-endmills",
			Name: "12mm 4-Flute Solid Carbide Square Endmill (HRC55)",
			Slug: "12mm-4flute-carbide-square-endmill",
			SKU:  "KT-EM-12SQ", Brand: "YG-1 / Sandvik",
			ShortDesc: "Variable-helix AlTiN coated carbide endmill for chatter-free side milling and slotting.",
			Desc:      "Designed with unequal flute spacing to dampen harmonics in alloy steel, tool steel, and cast iron.",
			ImageURL:  "/images/endmills-studio.jpg", PriceNew: 2450, PriceOld: 1200, CondAvail: "both", Featured: true,
			Specs: map[string]string{"Diameter": "12.0 mm", "Flutes": "4 (Variable Helix)", "OAL": "75 mm", "Coating": "AlTiN (55 HRC)"},
		},
		{
			CatSlug: "endmills", SubSlug: "ball-nose-endmills",
			Name: "R5.0 (10mm) 2-Flute Carbide Ball Nose Endmill",
			Slug: "r5-10mm-carbide-ball-nose-endmill",
			SKU:  "KT-EM-10BN", Brand: "Mitsubishi / OSG",
			ShortDesc: "High-precision +/-0.01mm ball radius cutter for 3D die & mold finishing.",
			Desc:      "Smooth chip gullet and rigid core geometry produce mirror-grade 3D surface finishes.",
			ImageURL:  "/images/endmills-studio.jpg", PriceNew: 2680, PriceOld: 1350, CondAvail: "both", Featured: false,
			Specs: map[string]string{"Radius": "R5.0 mm (Ø10mm)", "Flutes": "2", "Material": "Micro-Grain Carbide", "Coating": "TiSiN"},
		},
		{
			CatSlug: "endmills", SubSlug: "roughing-endmills",
			Name: "16mm HSS-Co8 Fine-Pitch Roughing Endmill",
			Slug: "16mm-hssco8-roughing-endmill",
			SKU:  "KT-EM-16RG", Brand: "Miranda / Dormer",
			ShortDesc: "8% Cobalt knuckle-profile hogging cutter for aggressive heavy-duty slotting.",
			Desc:      "Breaks chips into short manageable segments to maximize MRR on conventional and CNC milling machines.",
			ImageURL:  "/images/endmills-studio.jpg", PriceNew: 3150, PriceOld: 1700, CondAvail: "both", Featured: false,
			Specs: map[string]string{"Diameter": "16.0 mm", "Flutes": "4 Corrugated", "Material": "HSS-Co8", "Shank": "16mm Weldon"},
		},
		{
			CatSlug: "inserts", SubSlug: "turning-inserts",
			Name: "CNMG 120408-PM CVD Coated Carbide Turning Insert",
			Slug: "cnmg-120408-pm-turning-insert",
			SKU:  "KT-INS-CNMG12", Brand: "Sandvik / Kennametal",
			ShortDesc: "80° rhombic negative insert for medium roughing & semi-finishing on steel.",
			Desc:      "Thick TiCN + Al2O3 CVD coating resists crater wear at high surface speeds. Enquire per piece or 10-insert box.",
			ImageURL:  "/images/inserts-studio.jpg", PriceNew: 380, PriceOld: 190, CondAvail: "both", Featured: true,
			Specs: map[string]string{"ISO Code": "CNMG 120408-PM", "Grade": "P25 CVD", "Nose Radius": "0.8 mm", "Edges": "4 Double-Sided"},
		},
		{
			CatSlug: "inserts", SubSlug: "milling-inserts",
			Name: "APMT 1604 PDER-M2 PVD Milling Insert",
			Slug: "apmt-1604-pder-milling-insert",
			SKU:  "KT-INS-APMT16", Brand: "TaeguTec / Korloy",
			ShortDesc: "90° shoulder milling insert with positive rake for low-horsepower VMCs and tough steels.",
			Desc:      "Reinforced cutting edge handles interrupted cuts smoothly in mild steel, P20 mold steel, and stainless alloys.",
			ImageURL:  "/images/inserts-studio.jpg", PriceNew: 340, PriceOld: 175, CondAvail: "both", Featured: false,
			Specs: map[string]string{"ISO Code": "APMT 1604 PDER", "Application": "90° Shoulder / Face Milling", "Grade": "PVD AlTiN", "Edges": "2"},
		},
	}

	for _, p := range products {
		specsJSON, err := json.Marshal(p.Specs)
		if err != nil {
			return err
		}
		cid := catIDs[p.CatSlug]
		sid := subIDs[p.SubSlug]
		_, err = pool.Exec(ctx, `
			INSERT INTO products (
				category_id, subcategory_id, name, slug, sku, brand,
				short_description, description, image_url, gallery_urls,
				price_new, price_old, condition_availability, specs, is_featured, is_active
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'[]'::jsonb,$10,$11,$12,$13,$14,true)
		`, cid, sid, p.Name, p.Slug, p.SKU, p.Brand, p.ShortDesc, p.Desc, p.ImageURL, p.PriceNew, p.PriceOld, p.CondAvail, specsJSON, p.Featured)
		if err != nil {
			return fmt.Errorf("seed product %s: %w", p.SKU, err)
		}
	}

	log.Printf("Seeded 4 categories, 16 subcategories, and %d precision tool products", len(products))
	return nil
}
