import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Document } from "@/lib/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Plus, X } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { uploadFiles } from "@/lib/api";

interface AddDocumentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onAddDocuments: (documents: Document[]) => void;
  allDocuments: Document[] | undefined;
}

export const AddDocumentDialog = ({
  isOpen,
  onClose,
  onAddDocuments,
  allDocuments,
}: AddDocumentDialogProps) => {
  const [selectedDocs, setSelectedDocs] = useState<Document[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const queryClient = useQueryClient();

  const uploadFilesMutation = useMutation({
    mutationFn: (files: FileList) => {
      return uploadFiles(files, () => {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      uploadFilesMutation.mutate(e.target.files);
    }
  };

  const handleToggleDocument = (doc: Document) => {
    const newSelectedDocs = selectedDocs.some((d) => d.id === doc.id)
      ? selectedDocs.filter((d) => d.id !== doc.id)
      : [...selectedDocs, doc];
    setSelectedDocs(newSelectedDocs);
  };

  const handleAddClick = () => {
    onAddDocuments(selectedDocs);
    onClose();
  };

  const filteredDocuments = allDocuments?.filter((doc) =>
    doc.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  useEffect(() => {
    if (!isOpen) {
      setSelectedDocs([]);
      setSearchTerm("");
    }
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl h-[70vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Add or Upload Documents</DialogTitle>
        </DialogHeader>
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-4">
            <Input
              placeholder="Search documents..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="max-w-sm"
            />
          </div>
          <ScrollArea className="flex-1 border rounded-md">
            <div className="p-2">
              {filteredDocuments?.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-2 rounded-md hover:bg-secondary"
                >
                  <span>{doc.title}</span>
                  <Button
                    size="icon"
                    variant={selectedDocs.some(d => d.id === doc.id) ? "secondary" : "ghost"}
                    onClick={() => handleToggleDocument(doc)}
                  >
                    {selectedDocs.some(d => d.id === doc.id) ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </Button>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleAddClick}>Add Selected</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};