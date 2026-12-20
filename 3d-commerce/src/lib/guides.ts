export const guides = [
  { slug: "what-is-a-voxel", title: "What is a voxel? Pixels, voxels and 3D models explained", description: "A voxel is one cell in a three-dimensional grid. A pixel records a value at a position in an image. A voxel also has a position in depth, so it can describe the inside of an object.", sections: [
    { heading: "How many voxels fit in a 1 cm cube?", text: "Imagine slicing a 10 mm cube into ten layers, each 1 mm thick. Divide each layer into a grid of 10 × 10 squares. Each square and its depth form one voxel, giving 100 voxels per layer and 1,000 in the cube. With 0.5 mm spacing along every axis, the same cube needs 20 × 20 × 20 = 8,000 voxels." },
    { heading: "How does a voxel differ from a mesh?", text: "Imagine a hollow figurine. A voxel grid can label each cell as material or air, including the empty space inside. A triangle mesh describes the outer and inner surfaces instead. Both can describe a hollow print, but a mesh needs a closed boundary to define a solid unambiguously." },
    { heading: "Does a smaller voxel mean a smoother print?", text: "A finer grid can capture a curve more closely, but the printer still has to reproduce it. For example, a 0.1 mm print layer describes the step in height. It tells you nothing by itself about the smallest line the printer can make across that layer. Ask about the final size and the thinnest details before ordering a miniature." },
    { heading: "Where voxels are used", text: "Medical imaging, scientific simulations, games and modelling tools use voxel grids. Finer grids can capture more detail but require more memory. Polygon meshes instead describe surfaces using vertices and faces." },
    { heading: "From a digital model to a physical print", text: "A printer uses a printable model and slicing software to prepare manufacturing instructions. A voxel representation may be converted to a mesh first; it is not the same as printer layer height. Material, wall thickness and manufacturing settings also influence the finished object." },
    { heading: "Exploring Voxel3D models", text: "Voxel3D is a shop for physical 3D printed models and collectibles. Selected product pages include interactive previews so you can inspect the shape before ordering. The preview is a digital reference, not a guarantee of exact surface finish." }
  ], action: { href: "/shop", label: "Browse physical 3D printed models" } },
  { slug: "custom-3d-figurine-from-photo", title: "How to order a custom 3D printed figurine from a photo in India", description: "Prepare reference photos, choose a size and understand how to request a custom physical figurine.", sections: [
    { heading: "Prepare your reference images", text: "Use sharp photographs showing the subject clearly. Front and side views are helpful; avoid heavy filters and obstructions. A single image cannot reliably reveal hidden details, so additional angles reduce ambiguity. Only submit images you have permission to use." },
    { heading: "Choose the size and design", text: "Specify the approximate height, pose, clothing and important details. Think about the intended display space and whether a base is needed. Smaller models may require simplified fine features for durability." },
    { heading: "Request an estimate", text: "Choose a category and size in the Voxel3D custom studio, upload JPG or PNG reference photos and add your requirements. A 3D file is optional. Our team reviews the request and confirms feasibility, the final price and delivery plan through WhatsApp before production." },
    { heading: "Before confirming the order", text: "Confirm the size, expected finish, price and delivery arrangements. Custom modelling requires interpretation, so communicate important features early. Review the current shipping and refund policies before placing your order." }
  ], action: { href: "/custom", label: "Request your custom figurine" } },
  { slug: "3d-printing-cost-india", title: "How much does a 3D printed model cost in India?", description: "Understand the factors behind prices of 3D printed figures, collectibles and custom models.", sections: [
    { heading: "Size and geometry", text: "A taller model generally requires more material and printing time, although geometry, hollowing and support structures matter. Scaling every dimension by two increases solid volume eightfold, but the actual print cost does not necessarily follow that ratio." },
    { heading: "Material and finish", text: "Material choice, print settings, surface preparation, assembly and painting can affect production cost. Ask what finish is included in a quote instead of directly comparing different materials or unfinished and finished models." },
    { heading: "Ready-made versus custom models", text: "An existing design can be simpler to prepare than a custom request requiring modelling work and reference review. The work depends on complexity. Browse our current catalog for actual prices rather than relying on a fixed nationwide price estimate." },
    { heading: "Comparing the final cost", text: "Check the selected size, price including applicable GST and delivery charges. For a custom model, share photographs and dimensions to receive an estimate, then confirm the final quote before payment." }
  ], action: { href: "/custom", label: "Get a custom model estimate" } },
  { slug: "buying-anime-figurines-india", title: "Buying anime figurines in India: a collector's guide", description: "A checklist for choosing physical anime figurines by size, material, finish and delivery.", sections: [
    { heading: "Choose a figure that fits your display", text: "Measure the shelf or desk space and check the listed height and base dimensions. A dynamic pose may take up more space than a standing figure of the same height. Consider how the model will sit alongside other collectibles." },
    { heading: "Inspect the product details", text: "Look for clear images, material information and size options. Where an interactive preview is provided, rotate the model to inspect its shape from multiple angles. Check whether photos show the actual finished product or a digital representation." },
    { heading: "Understand what you are ordering", text: "A physical 3D printed display model is not a downloadable file. Do not assume that a figure is officially licensed, articulated or painted unless the listing confirms it. Verify the finish and included accessories before buying." },
    { heading: "Check shipping and care", text: "Review the delivery estimate and damage and return policies. Keep display pieces away from excessive heat and direct sunlight and follow material-specific care instructions. Browse the current catalog for available characters and sizes." }
  ], action: { href: "/shop", label: "Explore the current collection" } },
{
  "slug": "choosing-3d-printing-services-india",
  "title": "How to choose a 3D printing service in India",
  "description": "Compare online 3D printing services in Delhi and across India for custom physical models.",
  "sections": [
    {
      "heading": "Match the service to your project",
      "text": "Decorative figurines need surface detail, a suitable finish and display dimensions. Engineering parts may require tolerances and mechanical testing instead. Confirm that the supplier supports your requirements before paying."
    },
    {
      "heading": "Local or online 3D printing?",
      "text": "If you search for 3D printing near me, check whether in-person collection is available. Voxel3D is based in New Delhi and accepts online requests for physical custom models; ask the team about delivery rather than assuming walk-in service."
    },
    {
      "heading": "Prepare a quotation request",
      "text": "Provide the height, reference photographs or existing 3D file, quantity, finish and deadline. Complex designs require a feasibility review. Compare the complete price including applicable GST and delivery."
    }
  ],
  "action": {
    "href": "/custom",
    "label": "Request a custom model"
  }
},
{
  "slug": "custom-action-figures-india",
  "title": "Custom action figures and character figurines in India",
  "description": "Plan a custom figure, including pose, articulation, scale and reference photographs.",
  "sections": [
    {
      "heading": "Display figures versus articulated action figures",
      "text": "Static collectibles and articulated action figures have different design requirements. Moving joints require clearance, suitable materials and testing. Ask whether articulation is supported before ordering; it is not automatically included."
    },
    {
      "heading": "Reference images and scale",
      "text": "Supply clear views of the character, specify its pose and choose a height suitable for your shelf. Include accessories or a base if needed. Fine details may need simplification or thicker features for manufacturing."
    },
    {
      "heading": "Confirm the design before production",
      "text": "Use the custom request form to communicate the desired finish and size. The team reviews the requirements before confirming feasibility, price and delivery arrangements. Only provide references you have permission to use."
    }
  ],
  "action": {
    "href": "/custom",
    "label": "Request a custom model"
  }
},
{
  "slug": "custom-cosplay-helmets-masks-india",
  "title": "Custom 3D printed cosplay helmets and masks in India",
  "description": "Prepare measurements and references for custom cosplay masks, helmets and props.",
  "sections": [
    {
      "heading": "Display prop or wearable cosplay?",
      "text": "Decide whether the helmet or mask is for display or intended to be worn. Wearable designs require attention to fit, visibility, ventilation and weight. A costume prop is not protective equipment and must not be used as a safety helmet."
    },
    {
      "heading": "Supply useful measurements",
      "text": "Measure head circumference and the relevant width and height, accounting for padding and hair. Send reference photographs or drawings. Ask whether the required fit, material and dimensions can be achieved before ordering."
    },
    {
      "heading": "Plan assembly and finish",
      "text": "Large props may need printing in sections. Confirm whether assembly, surface finishing and painting are included and how the finished piece will be packed. Request a quote before committing to an event deadline."
    }
  ],
  "action": {
    "href": "/custom",
    "label": "Request a custom model"
  }
},
{
  "slug": "3d-printed-toys-and-personalized-gifts",
  "title": "3D printed toys, collectibles and personalized gift ideas in India",
  "description": "Choose a display model or personalized 3D printed gift suited to the recipient.",
  "sections": [
    {
      "heading": "Match the gift to the recipient",
      "text": "A character statue, miniature display piece or personalized model can suit a collector. Choose a theme they enjoy and check the display space. For a personal gift, share photos and details that make the subject recognizable."
    },
    {
      "heading": "Check suitability before buying",
      "text": "Not every 3D printed figure is a toy. Small parts, pointed details and fragile accessories may be unsuitable for children. Unless age suitability and safety testing are confirmed, treat a collectible as a decorative display item."
    },
    {
      "heading": "Budget and delivery",
      "text": "Compare available sizes and the actual price including applicable GST and delivery. For personalized items, allow time for design review and production; confirm the timeline directly before ordering for an occasion."
    }
  ],
  "action": {
    "href": "/shop",
    "label": "Browse available models"
  }
},
{
  "slug": "bulk-3d-printing-india",
  "title": "Bulk 3D printing orders in India: a buyer's checklist",
  "description": "Prepare a bulk custom model enquiry for an event, business or collector group.",
  "sections": [
    {
      "heading": "Specify quantity and design",
      "text": "State the number of pieces, dimensions, design files or reference images and finish. List different designs or sizes separately. Clear specifications help a manufacturer assess the order consistently."
    },
    {
      "heading": "Review a sample before a batch",
      "text": "For repeated models, discuss sample or design approval before committing to the quantity. Production time, packing and consistency depend on design complexity and manufacturing capacity. Confirm the review process."
    },
    {
      "heading": "Request an accurate quote",
      "text": "Share quantity, deadline, delivery destination and any packaging requirements through the Voxel3D contact page. Confirm the final price and delivery plan rather than assuming a volume discount or turnaround."
    }
  ],
  "action": {
    "href": "/custom",
    "label": "Request a custom model"
  }
},
{
  "slug": "3d-printing-price-per-gram",
  "title": "3D printing price per gram: what does it include?",
  "description": "Understand why weight is only one part of the price of a finished 3D printed model.",
  "sections": [
    {
      "heading": "Weight is not the entire cost",
      "text": "A per-gram estimate accounts for material consumption, but printing time, support structures, machine use and waste affect manufacturing costs too. Models of identical weight can take different amounts of time."
    },
    {
      "heading": "Consider modelling and finishing",
      "text": "Custom figurines may require design preparation, support removal, surface finishing or assembly. Ask which steps are included in the quotation. The weight of a finished model may differ from total material consumed."
    },
    {
      "heading": "Compare the complete quote",
      "text": "Instead of assuming one nationwide per-gram rate, compare quotations for the same material, dimensions and finish. Check GST and delivery. Use the custom studio to request an estimate for your design."
    }
  ],
  "action": {
    "href": "/custom",
    "label": "Request a custom model"
  }
},
{
  "slug": "resin-vs-pla-3d-printed-figurines",
  "title": "Resin vs PLA 3D printed figurines: choosing a material",
  "description": "Compare common resin and PLA printing methods for display models and collectibles.",
  "sections": [
    {
      "heading": "Detail and printing method",
      "text": "Many resin printers cure liquid photopolymer in layers and can reproduce fine details. PLA is commonly printed using fused filament fabrication. Layer visibility depends on the printer, settings and design, not only material."
    },
    {
      "heading": "Durability and finishing",
      "text": "Resin formulations vary in brittleness and PLA can soften with heat. Both may need surface preparation before painting. Follow material-specific care guidance and keep display models away from excessive heat and sunlight."
    },
    {
      "heading": "Choose based on actual specifications",
      "text": "Ask which material is used, whether the item is finished or painted and how thin features are supported. Do not assume every model is made of resin or PLA. Review the specification and photographs before buying."
    }
  ],
  "action": {
    "href": "/shop",
    "label": "Browse available models"
  }
}
] as const;
