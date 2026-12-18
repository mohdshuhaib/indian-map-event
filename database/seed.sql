-- ============================================================================
-- Interactive India Map Quiz - Seed Data
-- Inserts Session 1, 4 default Teams, and all 32 pre-loaded Questions.
-- Coordinates are normalized to viewBox="0 0 1000 1200" matching /public/maps/india-outline.jpg
-- ============================================================================

-- 1. Default Active Session
insert into public.sessions (name, is_active)
values ('Session 1', true);

-- 2. Default 4 Teams (2 on Set 1, 2 on Set 2)
insert into public.teams (name, assigned_set) values
  ('Team 1', 1),
  ('Team 2', 1),
  ('Team 3', 2),
  ('Team 4', 2);

-- ============================================================================
-- 3. Set 1 — Drawing Questions (7)
-- ============================================================================
insert into public.questions (set_number, title, question_type, marks, tolerance, target_geometry) values
(1, 'Konkan coast', 'draw', 10, 32, '{
  "type": "polyline",
  "points": [
    {"x": 212, "y": 585},
    {"x": 215, "y": 625},
    {"x": 222, "y": 675},
    {"x": 230, "y": 725},
    {"x": 240, "y": 775},
    {"x": 248, "y": 815}
  ]
}'::jsonb),

(1, 'Eastern Ghats', 'draw', 10, 36, '{
  "type": "polyline",
  "points": [
    {"x": 585, "y": 595},
    {"x": 540, "y": 650},
    {"x": 485, "y": 715},
    {"x": 445, "y": 780},
    {"x": 415, "y": 850},
    {"x": 385, "y": 910}
  ]
}'::jsonb),

(1, 'Indus', 'draw', 10, 35, '{
  "type": "polyline",
  "points": [
    {"x": 355, "y": 125},
    {"x": 295, "y": 95},
    {"x": 235, "y": 75},
    {"x": 200, "y": 120},
    {"x": 165, "y": 205},
    {"x": 130, "y": 295},
    {"x": 95, "y": 385},
    {"x": 65, "y": 470}
  ]
}'::jsonb),

(1, 'Kaveri', 'draw', 10, 30, '{
  "type": "polyline",
  "points": [
    {"x": 288, "y": 900},
    {"x": 325, "y": 912},
    {"x": 365, "y": 928},
    {"x": 412, "y": 942}
  ]
}'::jsonb),

(1, 'Railway network from Mumbai to Wadi', 'draw', 10, 32, '{
  "type": "polyline",
  "points": [
    {"x": 215, "y": 625},
    {"x": 248, "y": 655},
    {"x": 295, "y": 692},
    {"x": 342, "y": 738}
  ]
}'::jsonb),

(1, 'Deccan Plateau', 'draw', 10, 35, '{
  "type": "polygon",
  "points": [
    {"x": 240, "y": 595},
    {"x": 465, "y": 590},
    {"x": 430, "y": 750},
    {"x": 355, "y": 875},
    {"x": 270, "y": 845},
    {"x": 235, "y": 700}
  ]
}'::jsonb),

(1, 'India Pakistan border (3323 KM)', 'draw', 10, 35, '{
  "type": "polyline",
  "points": [
    {"x": 205, "y": 78},
    {"x": 215, "y": 155},
    {"x": 238, "y": 215},
    {"x": 195, "y": 275},
    {"x": 148, "y": 338},
    {"x": 100, "y": 388},
    {"x": 115, "y": 452},
    {"x": 42, "y": 482}
  ]
}'::jsonb);

-- ============================================================================
-- 4. Set 1 — Click Questions (9)
-- ============================================================================
insert into public.questions (set_number, title, question_type, marks, tolerance, target_geometry) values
(1, 'Bay of Bengal', 'click', 10, 40, '{
  "type": "polygon",
  "points": [
    {"x": 525, "y": 640},
    {"x": 790, "y": 600},
    {"x": 850, "y": 980},
    {"x": 470, "y": 1060},
    {"x": 435, "y": 860}
  ]
}'::jsonb),

(1, 'Chhattisgarh', 'click', 10, 30, '{
  "type": "polygon",
  "points": [
    {"x": 495, "y": 445},
    {"x": 548, "y": 455},
    {"x": 545, "y": 545},
    {"x": 495, "y": 635},
    {"x": 458, "y": 605},
    {"x": 468, "y": 510}
  ]
}'::jsonb),

(1, 'Sikkim', 'click', 10, 26, '{
  "type": "circle",
  "cx": 680,
  "cy": 304,
  "r": 24
}'::jsonb),

(1, 'Madurai', 'click', 10, 28, '{
  "type": "circle",
  "cx": 362,
  "cy": 1002,
  "r": 28
}'::jsonb),

(1, 'Pondicherry', 'click', 10, 28, '{
  "type": "circle",
  "cx": 412,
  "cy": 918,
  "r": 28
}'::jsonb),

(1, 'Agra', 'click', 10, 28, '{
  "type": "circle",
  "cx": 356,
  "cy": 328,
  "r": 28
}'::jsonb),

(1, 'Daman', 'click', 10, 28, '{
  "type": "circle",
  "cx": 204,
  "cy": 566,
  "r": 28
}'::jsonb),

(1, 'Jaipur', 'click', 10, 30, '{
  "type": "circle",
  "cx": 282,
  "cy": 352,
  "r": 30
}'::jsonb),

(1, 'Kolkata', 'click', 10, 30, '{
  "type": "circle",
  "cx": 665,
  "cy": 492,
  "r": 30
}'::jsonb);

-- ============================================================================
-- 5. Set 2 — Drawing Questions (7)
-- ============================================================================
insert into public.questions (set_number, title, question_type, marks, tolerance, target_geometry) values
(2, 'Malabar coast', 'draw', 10, 32, '{
  "type": "polyline",
  "points": [
    {"x": 258, "y": 850},
    {"x": 275, "y": 905},
    {"x": 292, "y": 965},
    {"x": 310, "y": 1030},
    {"x": 330, "y": 1070}
  ]
}'::jsonb),

(2, 'Eastern ghats', 'draw', 10, 36, '{
  "type": "polyline",
  "points": [
    {"x": 585, "y": 595},
    {"x": 540, "y": 650},
    {"x": 485, "y": 715},
    {"x": 445, "y": 780},
    {"x": 415, "y": 850},
    {"x": 385, "y": 910}
  ]
}'::jsonb),

(2, 'Godavari', 'draw', 10, 32, '{
  "type": "polyline",
  "points": [
    {"x": 240, "y": 618},
    {"x": 315, "y": 642},
    {"x": 395, "y": 662},
    {"x": 468, "y": 685},
    {"x": 525, "y": 725}
  ]
}'::jsonb),

(2, 'Narmada', 'draw', 10, 30, '{
  "type": "polyline",
  "points": [
    {"x": 455, "y": 502},
    {"x": 380, "y": 512},
    {"x": 300, "y": 522},
    {"x": 220, "y": 532}
  ]
}'::jsonb),

(2, 'Railway network from Amritsar to Delhi', 'draw', 10, 30, '{
  "type": "polyline",
  "points": [
    {"x": 248, "y": 202},
    {"x": 274, "y": 228},
    {"x": 304, "y": 258},
    {"x": 330, "y": 290}
  ]
}'::jsonb),

(2, 'W. Himalayan', 'draw', 10, 35, '{
  "type": "polygon",
  "points": [
    {"x": 215, "y": 55},
    {"x": 355, "y": 55},
    {"x": 425, "y": 225},
    {"x": 385, "y": 275},
    {"x": 270, "y": 215},
    {"x": 210, "y": 130}
  ]
}'::jsonb),

(2, 'India-Nepal border (1751 KM)', 'draw', 10, 32, '{
  "type": "polyline",
  "points": [
    {"x": 420, "y": 255},
    {"x": 472, "y": 300},
    {"x": 535, "y": 328},
    {"x": 605, "y": 342},
    {"x": 665, "y": 340}
  ]
}'::jsonb);

-- ============================================================================
-- 6. Set 2 — Click Questions (9)
-- ============================================================================
insert into public.questions (set_number, title, question_type, marks, tolerance, target_geometry) values
(2, 'Arabian Sea', 'click', 10, 40, '{
  "type": "polygon",
  "points": [
    {"x": 25, "y": 560},
    {"x": 200, "y": 580},
    {"x": 250, "y": 860},
    {"x": 295, "y": 1080},
    {"x": 25, "y": 1080}
  ]
}'::jsonb),

(2, 'Haryana', 'click', 10, 28, '{
  "type": "polygon",
  "points": [
    {"x": 268, "y": 248},
    {"x": 318, "y": 245},
    {"x": 332, "y": 298},
    {"x": 288, "y": 312},
    {"x": 262, "y": 280}
  ]
}'::jsonb),

(2, 'Manipur', 'click', 10, 26, '{
  "type": "circle",
  "cx": 845,
  "cy": 408,
  "r": 26
}'::jsonb),

(2, 'Bangalore', 'click', 10, 30, '{
  "type": "circle",
  "cx": 348,
  "cy": 885,
  "r": 30
}'::jsonb),

(2, 'Mumbai', 'click', 10, 28, '{
  "type": "circle",
  "cx": 214,
  "cy": 625,
  "r": 28
}'::jsonb),

(2, 'Lucknow', 'click', 10, 30, '{
  "type": "circle",
  "cx": 452,
  "cy": 355,
  "r": 30
}'::jsonb),

(2, 'Diu', 'click', 10, 28, '{
  "type": "circle",
  "cx": 152,
  "cy": 548,
  "r": 28
}'::jsonb),

(2, 'Bhopal', 'click', 10, 30, '{
  "type": "circle",
  "cx": 342,
  "cy": 485,
  "r": 30
}'::jsonb),

(2, 'Ahmedabad', 'click', 10, 30, '{
  "type": "circle",
  "cx": 195,
  "cy": 472,
  "r": 30
}'::jsonb);
